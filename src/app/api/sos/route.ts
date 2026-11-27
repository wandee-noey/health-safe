import { NextResponse, type NextRequest } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { getPool } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { getFallbackStore } from "@/lib/fallback-store";
import { buildSosAlertFlexMessage, notifyCaregiversForElderly } from "@/lib/line";
import { getCurrentUser } from "@/lib/session";

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "กรุณาเข้าสู่ระบบก่อน" }, { status: 401 });
  }
  if (user.role !== "elderly") {
    return NextResponse.json(
      { error: "สิทธิ์ RBAC ปฏิเสธการเข้าถึง: เฉพาะบทบาทผู้สูงอายุ (Elderly) เท่านั้นที่กดปุ่ม SOS ได้" },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as {
      latitude?: number | null;
      longitude?: number | null;
      message?: string;
      source?: "web" | "liff";
    };

    const latitude =
      typeof body.latitude === "number" && !Number.isNaN(body.latitude)
        ? body.latitude
        : null;
    const longitude =
      typeof body.longitude === "number" && !Number.isNaN(body.longitude)
        ? body.longitude
        : null;
    const message =
      body.message?.trim() || "กดปุ่มฉุกเฉิน SOS ขอความช่วยเหลือเร่งด่วน!";
    const source = body.source === "liff" ? "liff" : "web";

    const timestampText = new Date().toLocaleString("th-TH", {
      dateStyle: "medium",
      timeStyle: "short",
    });
    const appUrl = getEnv("NEXT_PUBLIC_APP_URL", request.nextUrl.origin);

    let sosId = 0;
    let notifyResult = {
      totalCaregivers: 0,
      pushedCount: 0,
      details: [] as string[],
    };

    try {
      const pool = await getPool();
      const [inserted] = await pool.execute<ResultSetHeader>(
        `INSERT INTO sos_alerts (elderly_id, status, latitude, longitude, message, source, line_notified)
         VALUES (?, 'pending', ?, ?, ?, ?, 0)`,
        [user.id, latitude, longitude, message, source]
      );
      sosId = inserted.insertId;

      const flexMessage = buildSosAlertFlexMessage({
        sosId,
        elderlyName: user.display_name,
        elderlyPhone: user.phone,
        latitude,
        longitude,
        message,
        timestampText,
        appUrl,
      });

      notifyResult = await notifyCaregiversForElderly(user.id, [flexMessage]);
      if (notifyResult.pushedCount > 0) {
        await pool.execute("UPDATE sos_alerts SET line_notified = 1 WHERE id = ?", [
          sosId,
        ]);
      }
    } catch {
      const store = getFallbackStore();
      sosId = (store.sos[store.sos.length - 1]?.id || 0) + 1;
      store.sos.push({
        id: sosId,
        elderly_id: user.id,
        status: "pending",
        latitude,
        longitude,
        message,
        source,
        acknowledged_by: null,
        acknowledged_at: null,
        resolved_at: null,
        line_notified: 0,
        created_at: new Date().toISOString().slice(0, 19).replace("T", " "),
      });
      notifyResult = {
        totalCaregivers: 1,
        pushedCount: 0,
        details: ["โหมดจำลอง (รอใส่ DB_PASSWORD และ Token ของ LINE OA ใน .env.local)"],
      };
    }

    return NextResponse.json({
      ok: true,
      sosId,
      timestampText,
      notification: notifyResult,
      preview: {
        sosId,
        elderlyName: user.display_name,
        elderlyPhone: user.phone,
        latitude,
        longitude,
        message,
        timestampText,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to trigger SOS";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const pool = await getPool();
  if (user.role === "elderly") {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT sa.*, ack.display_name AS acknowledged_by_name
       FROM sos_alerts sa
       LEFT JOIN users ack ON ack.id = sa.acknowledged_by
       WHERE sa.elderly_id = ?
       ORDER BY sa.created_at DESC
       LIMIT 15`,
      [user.id]
    );
    return NextResponse.json({ alerts: rows });
  }

  if (user.role === "caregiver") {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT sa.*, u.display_name AS elderly_name, u.phone AS elderly_phone,
              ack.display_name AS acknowledged_by_name
       FROM sos_alerts sa
       INNER JOIN caregiver_links cl ON cl.elderly_id = sa.elderly_id
       INNER JOIN users u ON u.id = sa.elderly_id
       LEFT JOIN users ack ON ack.id = sa.acknowledged_by
       WHERE cl.caregiver_id = ?
       ORDER BY FIELD(sa.status, 'pending', 'acknowledged', 'resolved'), sa.created_at DESC
       LIMIT 30`,
      [user.id]
    );
    return NextResponse.json({ alerts: rows });
  }

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT sa.*, u.display_name AS elderly_name, u.phone AS elderly_phone,
            ack.display_name AS acknowledged_by_name
     FROM sos_alerts sa
     INNER JOIN users u ON u.id = sa.elderly_id
     LEFT JOIN users ack ON ack.id = sa.acknowledged_by
     ORDER BY FIELD(sa.status, 'pending', 'acknowledged', 'resolved'), sa.created_at DESC
     LIMIT 50`
  );
  return NextResponse.json({ alerts: rows });
}
