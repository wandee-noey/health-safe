import { NextResponse, type NextRequest } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getPool } from "@/lib/db";
import { getFallbackStore } from "@/lib/fallback-store";
import { getCurrentAdmin, getCurrentUser } from "@/lib/session";

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "กรุณาเข้าสู่ระบบก่อน" }, { status: 401 });
  }
  if (user.role !== "caregiver") {
    return NextResponse.json(
      { error: "สิทธิ์ RBAC ปฏิเสธ: เฉพาะลูกหลาน/ผู้ดูแลเท่านั้นที่ผูกบัญชีด้วยรหัสครอบครัวได้" },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as {
      familyCode?: string;
      relationship?: string;
    };
    const code = (body.familyCode || "").trim();
    const relationship = (body.relationship || "ลูกหลาน/ญาติ").trim();

    if (!code) {
      return NextResponse.json(
        { error: "กรุณากรอกรหัสครอบครัว 6 หลักของผู้สูงอายุ" },
        { status: 400 }
      );
    }

    try {
      const pool = await getPool();
      const [elderlyRows] = await pool.execute<RowDataPacket[]>(
        "SELECT id, display_name FROM users WHERE family_code = ? AND role = 'elderly' AND is_active = 1 LIMIT 1",
        [code]
      );

      if (elderlyRows.length === 0) {
        return NextResponse.json(
          { error: `ไม่พบผู้สูงอายุที่ใช้รหัสครอบครัว "${code}" กรุณาตรวจสอบรหัสอีกครั้ง` },
          { status: 404 }
        );
      }

      const elderly = elderlyRows[0];
      await pool.execute(
        `INSERT INTO caregiver_links (elderly_id, caregiver_id, relationship)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE relationship = VALUES(relationship)`,
        [elderly.id, user.id, relationship]
      );

      return NextResponse.json({
        ok: true,
        elderlyName: elderly.display_name,
      });
    } catch {
      const store = getFallbackStore();
      const elderly = store.users.find(
        (u) => u.family_code === code && u.role === "elderly" && u.is_active === 1
      );
      if (!elderly) {
        return NextResponse.json(
          { error: `ไม่พบผู้สูงอายุที่ใช้รหัสครอบครัว "${code}"` },
          { status: 404 }
        );
      }
      const existing = store.links.find(
        (lk) => lk.elderly_id === elderly.id && lk.caregiver_id === user.id
      );
      if (existing) {
        existing.relationship = relationship;
      } else {
        store.links.push({
          id: (store.links[store.links.length - 1]?.id || 0) + 1,
          elderly_id: elderly.id,
          caregiver_id: user.id,
          relationship,
          created_at: new Date().toISOString().slice(0, 19).replace("T", " "),
        });
      }
      return NextResponse.json({
        ok: true,
        elderlyName: elderly.display_name,
      });
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to link family code";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const [admin, user] = await Promise.all([getCurrentAdmin(), getCurrentUser()]);
  if (!admin && (!user || user.role !== "caregiver")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = request.nextUrl;
  const linkId = Number(searchParams.get("id"));
  if (!linkId) {
    return NextResponse.json({ error: "Missing link id" }, { status: 400 });
  }

  try {
    const pool = await getPool();
    if (admin) {
      await pool.execute("DELETE FROM caregiver_links WHERE id = ?", [linkId]);
    } else if (user) {
      await pool.execute(
        "DELETE FROM caregiver_links WHERE id = ? AND caregiver_id = ?",
        [linkId, user.id]
      );
    }
  } catch {
    const store = getFallbackStore();
    store.links = store.links.filter((lk) =>
      admin
        ? lk.id !== linkId
        : !(lk.id === linkId && lk.caregiver_id === user?.id)
    );
  }

  return NextResponse.json({ ok: true });
}
