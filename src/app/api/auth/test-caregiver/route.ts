import { NextResponse, type NextRequest } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { getPool } from "@/lib/db";
import { findDemoUserByRole } from "@/lib/fallback-store";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/lib/session";

async function ensureTestCaregiverId(): Promise<number> {
  try {
    const pool = await getPool();

    // Ensure test elderly account exists so the test caregiver has someone linked
    let elderlyId: number;
    const [elderlyRows] = await pool.execute<RowDataPacket[]>(
      "SELECT id FROM users WHERE line_user_id = 'test_elderly_01' LIMIT 1"
    );
    if (elderlyRows.length > 0) {
      elderlyId = Number(elderlyRows[0].id);
    } else {
      const [insElderly] = await pool.execute<ResultSetHeader>(
        `INSERT INTO users (line_user_id, display_name, phone, role, is_onboarded, family_code, blood_type, chronic_note, is_active)
         VALUES ('test_elderly_01', 'คุณยายสมศรี ใจดี (Test)', '081-234-5678', 'elderly', 1, '884920', 'O', 'ความดันโลหิตสูง, แพ้ยาแอสไพริน', 1)`
      );
      elderlyId = insElderly.insertId;
    }

    // Find or create test caregiver account
    let caregiverId: number;
    const [cgRows] = await pool.execute<RowDataPacket[]>(
      "SELECT id, role, is_active FROM users WHERE line_user_id = 'test_caregiver_01' LIMIT 1"
    );
    if (cgRows.length > 0) {
      caregiverId = Number(cgRows[0].id);
      if (cgRows[0].role !== "caregiver" || Number(cgRows[0].is_active) !== 1) {
        await pool.execute(
          "UPDATE users SET role = 'caregiver', is_active = 1, is_onboarded = 1 WHERE id = ?",
          [caregiverId]
        );
      }
    } else {
      const [insCg] = await pool.execute<ResultSetHeader>(
        `INSERT INTO users (line_user_id, display_name, phone, role, is_onboarded, is_active)
         VALUES ('test_caregiver_01', 'พิมพ์ชนก ใจดี (Test หลานสาว)', '086-555-1920', 'caregiver', 1, 1)`
      );
      caregiverId = insCg.insertId;
    }

    // Auto-link to test elderly if test caregiver currently has no links
    const [linkRows] = await pool.execute<RowDataPacket[]>(
      "SELECT COUNT(*) AS cnt FROM caregiver_links WHERE caregiver_id = ?",
      [caregiverId]
    );
    if (Number(linkRows[0]?.cnt ?? 0) === 0) {
      await pool.execute(
        `INSERT INTO caregiver_links (elderly_id, caregiver_id, relationship)
         VALUES (?, ?, 'หลานสาว')
         ON DUPLICATE KEY UPDATE relationship = VALUES(relationship)`,
        [elderlyId, caregiverId]
      );
    }

    return caregiverId;
  } catch {
    const demo = findDemoUserByRole("caregiver");
    return demo?.id ?? 3;
  }
}

export async function GET(request: NextRequest) {
  const userId = await ensureTestCaregiverId();
  const token = await createSessionToken({ userId, role: "caregiver" });
  const res = NextResponse.redirect(new URL("/caregiver", request.url));
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
  return res;
}

export async function POST() {
  const userId = await ensureTestCaregiverId();
  const token = await createSessionToken({ userId, role: "caregiver" });
  const res = NextResponse.json({ ok: true, redirectTo: "/caregiver" });
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
  return res;
}
