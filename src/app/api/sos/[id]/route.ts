import { NextResponse, type NextRequest } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getPool } from "@/lib/db";
import { getFallbackStore } from "@/lib/fallback-store";
import { sendLinePushMessages } from "@/lib/line";
import { getCurrentAdmin, getCurrentUser } from "@/lib/session";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const [admin, user] = await Promise.all([getCurrentAdmin(), getCurrentUser()]);
  const actor = admin || (user?.role === "caregiver" ? user : null);

  if (!actor) {
    return NextResponse.json(
      { error: "สิทธิ์ RBAC ปฏิเสธ: เฉพาะลูกหลานผู้ดูแล หรือ เจ้าหน้าที่หลังบ้าน (Admin) เท่านั้นที่อัปเดตเคส SOS ได้" },
      { status: 403 }
    );
  }

  try {
    const { id } = await context.params;
    const sosId = Number(id);
    const body = (await request.json()) as {
      status?: "acknowledged" | "resolved";
    };
    const nextStatus = body.status === "resolved" ? "resolved" : "acknowledged";

    try {
      const pool = await getPool();
      const [sosRows] = await pool.execute<RowDataPacket[]>(
        `SELECT sa.id, sa.elderly_id, u.line_user_id AS elderly_line_id, u.display_name AS elderly_name
         FROM sos_alerts sa
         INNER JOIN users u ON u.id = sa.elderly_id
         WHERE sa.id = ?
         LIMIT 1`,
        [sosId]
      );

      if (sosRows.length === 0) {
        return NextResponse.json({ error: "ไม่พบรายการแจ้งเหตุ SOS" }, { status: 404 });
      }

      const sos = sosRows[0];

      // Caregiver can only acknowledge/resolve SOS for seniors in their own family!
      if (!admin && actor.role === "caregiver") {
        const [links] = await pool.execute<RowDataPacket[]>(
          "SELECT id FROM caregiver_links WHERE elderly_id = ? AND caregiver_id = ? LIMIT 1",
          [sos.elderly_id, actor.id]
        );
        if (links.length === 0) {
          return NextResponse.json(
            { error: "สิทธิ์ RBAC ปฏิเสธ: คุณไม่ได้ผูกเป็นผู้ดูแลของผู้สูงอายุท่านนี้" },
            { status: 403 }
          );
        }
      }

      if (nextStatus === "acknowledged") {
        await pool.execute(
          `UPDATE sos_alerts
           SET status = 'acknowledged', acknowledged_by = ?, acknowledged_at = NOW()
           WHERE id = ?`,
          [actor.id, sosId]
        );
      } else {
        await pool.execute(
          `UPDATE sos_alerts
           SET status = 'resolved',
               acknowledged_by = COALESCE(acknowledged_by, ?),
               acknowledged_at = COALESCE(acknowledged_at, NOW()),
               resolved_at = NOW()
           WHERE id = ?`,
          [actor.id, sosId]
        );
      }

      let elderlyLineNotified = false;
      if (sos.elderly_line_id) {
        const statusMsg =
          nextStatus === "acknowledged"
            ? `💚 อุ่นใจได้ครับ! ${actor.display_name} กดรับเรื่องขอความช่วยเหลือของคุณแล้ว และกำลังติดต่อเข้าช่วยเหลือ`
            : `✅ ปิดเคสช่วยเหลือเรียบร้อยแล้วโดย ${actor.display_name} ขอให้สุขภาพแข็งแรงครับ`;

        const pushRes = await sendLinePushMessages(String(sos.elderly_line_id), [
          { type: "text", text: statusMsg },
        ]);
        elderlyLineNotified = pushRes.sent;
      }

      return NextResponse.json({
        ok: true,
        sosId,
        status: nextStatus,
        elderlyLineNotified,
      });
    } catch {
      const store = getFallbackStore();
      const target = store.sos.find((s) => s.id === sosId);
      if (target) {
        const now = new Date().toISOString().slice(0, 19).replace("T", " ");
        target.status = nextStatus;
        target.acknowledged_by = target.acknowledged_by || actor.id;
        target.acknowledged_at = target.acknowledged_at || now;
        if (nextStatus === "resolved") target.resolved_at = now;
      }
      return NextResponse.json({
        ok: true,
        sosId,
        status: nextStatus,
        elderlyLineNotified: false,
      });
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to update SOS";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
