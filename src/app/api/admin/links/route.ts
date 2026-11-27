import { NextResponse, type NextRequest } from "next/server";
import { getPool } from "@/lib/db";
import { getFallbackStore } from "@/lib/fallback-store";
import { getCurrentAdmin } from "@/lib/session";

export async function POST(request: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json(
      { error: "สิทธิ์ RBAC ปฏิเสธ: เฉพาะผู้ดูแลระบบหลังบ้าน (Admin) เท่านั้น" },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as {
      elderlyId?: number;
      caregiverId?: number;
      relationship?: string;
    };

    const elderlyId = Number(body.elderlyId);
    const caregiverId = Number(body.caregiverId);
    const relationship = (body.relationship || "ลูกหลาน/ผู้ดูแล").trim();

    if (!elderlyId || !caregiverId) {
      return NextResponse.json(
        { error: "กรุณาเลือกทั้งผู้สูงอายุและผู้ดูแลให้ครบถ้วน" },
        { status: 400 }
      );
    }

    try {
      const pool = await getPool();
      await pool.execute(
        `INSERT INTO caregiver_links (elderly_id, caregiver_id, relationship)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE relationship = VALUES(relationship)`,
        [elderlyId, caregiverId, relationship]
      );
    } catch {
      const store = getFallbackStore();
      const exists = store.links.find(
        (lk) => lk.elderly_id === elderlyId && lk.caregiver_id === caregiverId
      );
      if (exists) {
        exists.relationship = relationship;
      } else {
        store.links.push({
          id: (store.links[store.links.length - 1]?.id || 0) + 1,
          elderly_id: elderlyId,
          caregiver_id: caregiverId,
          relationship,
          created_at: new Date().toISOString().slice(0, 19).replace("T", " "),
        });
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create link";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
