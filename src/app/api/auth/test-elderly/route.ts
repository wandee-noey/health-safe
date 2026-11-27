import { NextResponse, type NextRequest } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { getPool } from "@/lib/db";
import { findDemoUserByRole } from "@/lib/fallback-store";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/lib/session";

async function ensureTestElderlyId(): Promise<number> {
  try {
    const pool = await getPool();
    const [rows] = await pool.execute<RowDataPacket[]>(
      "SELECT id, role, is_active FROM users WHERE line_user_id = 'test_elderly_01' LIMIT 1"
    );
    if (rows.length > 0) {
      const id = Number(rows[0].id);
      if (rows[0].role !== "elderly" || Number(rows[0].is_active) !== 1) {
        await pool.execute(
          "UPDATE users SET role = 'elderly', is_active = 1, is_onboarded = 1 WHERE id = ?",
          [id]
        );
      }
      return id;
    }

    const [ins] = await pool.execute<ResultSetHeader>(
      `INSERT INTO users (line_user_id, display_name, phone, role, is_onboarded, family_code, blood_type, chronic_note, is_active)
       VALUES ('test_elderly_01', 'คุณยายสมศรี ใจดี (Test)', '081-234-5678', 'elderly', 1, '884920', 'O', 'ความดันโลหิตสูง, แพ้ยาแอสไพริน', 1)`
    );
    return ins.insertId;
  } catch {
    const demo = findDemoUserByRole("elderly");
    return demo?.id ?? 1;
  }
}

export async function GET(request: NextRequest) {
  const userId = await ensureTestElderlyId();
  const token = await createSessionToken({ userId, role: "elderly" });
  const res = NextResponse.redirect(new URL("/elderly", request.url));
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
  return res;
}

export async function POST() {
  const userId = await ensureTestElderlyId();
  const token = await createSessionToken({ userId, role: "elderly" });
  const res = NextResponse.json({ ok: true, redirectTo: "/elderly" });
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
  return res;
}
