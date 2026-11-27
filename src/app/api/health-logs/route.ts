import { NextResponse, type NextRequest } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { getPool } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { getFallbackStore } from "@/lib/fallback-store";
import { buildHealthReportFlexMessage, notifyCaregiversForElderly } from "@/lib/line";
import { getCurrentUser } from "@/lib/session";

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "กรุณาเข้าสู่ระบบก่อน" }, { status: 401 });
  }
  if (user.role !== "elderly") {
    return NextResponse.json(
      { error: "สิทธิ์ RBAC ปฏิเสธการเข้าถึง: เฉพาะบทบาทผู้สูงอายุ (Elderly) เท่านั้นที่กดรายงานสุขภาพได้" },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as {
      status?: "good" | "unwell";
      symptoms?: string[];
      systolic?: number | string | null;
      diastolic?: number | string | null;
      note?: string;
      source?: "web" | "liff";
    };

    const status = body.status === "unwell" ? "unwell" : "good";
    const symptomsText =
      Array.isArray(body.symptoms) && body.symptoms.length > 0
        ? body.symptoms.join(", ")
        : null;
    const systolic = body.systolic ? Number(body.systolic) : null;
    const diastolic = body.diastolic ? Number(body.diastolic) : null;
    const note = body.note?.trim() || null;
    const source = body.source === "liff" ? "liff" : "web";

    const timestampText = new Date().toLocaleString("th-TH", {
      dateStyle: "medium",
      timeStyle: "short",
    });
    const appUrl = getEnv("NEXT_PUBLIC_APP_URL", request.nextUrl.origin);

    const flexMessage = buildHealthReportFlexMessage({
      elderlyName: user.display_name,
      elderlyPhone: user.phone,
      status,
      symptoms: symptomsText,
      systolic,
      diastolic,
      note,
      timestampText,
      appUrl,
    });

    let logId = 0;
    let notifyResult = {
      totalCaregivers: 0,
      pushedCount: 0,
      details: [] as string[],
    };

    try {
      const pool = await getPool();
      const [inserted] = await pool.execute<ResultSetHeader>(
        `INSERT INTO health_logs (elderly_id, status, symptoms, systolic, diastolic, note, source, line_notified)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
        [user.id, status, symptomsText, systolic, diastolic, note, source]
      );
      logId = inserted.insertId;
      notifyResult = await notifyCaregiversForElderly(user.id, [flexMessage]);
      if (notifyResult.pushedCount > 0) {
        await pool.execute("UPDATE health_logs SET line_notified = 1 WHERE id = ?", [
          logId,
        ]);
      }
    } catch {
      const store = getFallbackStore();
      logId = (store.logs[store.logs.length - 1]?.id || 0) + 1;
      store.logs.push({
        id: logId,
        elderly_id: user.id,
        status,
        symptoms: symptomsText,
        systolic,
        diastolic,
        note,
        source,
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
      logId,
      status,
      timestampText,
      notification: notifyResult,
      preview: {
        elderlyName: user.display_name,
        status,
        symptoms: symptomsText,
        systolic,
        diastolic,
        note,
        timestampText,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to save health log";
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
      `SELECT id, elderly_id, status, symptoms, systolic, diastolic, note, source, line_notified, created_at
       FROM health_logs
       WHERE elderly_id = ?
       ORDER BY created_at DESC
       LIMIT 20`,
      [user.id]
    );
    return NextResponse.json({ logs: rows });
  }

  if (user.role === "caregiver") {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT hl.id, hl.elderly_id, u.display_name AS elderly_name, u.phone AS elderly_phone,
              hl.status, hl.symptoms, hl.systolic, hl.diastolic, hl.note, hl.source, hl.line_notified, hl.created_at
       FROM health_logs hl
       INNER JOIN caregiver_links cl ON cl.elderly_id = hl.elderly_id
       INNER JOIN users u ON u.id = hl.elderly_id
       WHERE cl.caregiver_id = ?
       ORDER BY hl.created_at DESC
       LIMIT 40`,
      [user.id]
    );
    return NextResponse.json({ logs: rows });
  }

  // admin
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT hl.id, hl.elderly_id, u.display_name AS elderly_name, u.phone AS elderly_phone,
            hl.status, hl.symptoms, hl.systolic, hl.diastolic, hl.note, hl.source, hl.line_notified, hl.created_at
     FROM health_logs hl
     INNER JOIN users u ON u.id = hl.elderly_id
     ORDER BY hl.created_at DESC
     LIMIT 60`
  );
  return NextResponse.json({ logs: rows });
}
