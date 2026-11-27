import { cookies } from "next/headers";
import type { RowDataPacket } from "mysql2/promise";
import { getPool } from "./db";
import { getFallbackStore } from "./fallback-store";
import {
  ADMIN_SESSION_COOKIE_NAME,
  createSessionToken,
  SESSION_COOKIE_NAME,
  type SessionPayload,
  verifySessionToken,
} from "./session-token";
import type { UserRecord } from "./types";

export {
  ADMIN_SESSION_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  createSessionToken,
  verifySessionToken,
  type SessionPayload,
};

/**
 * อ่านข้อมูลผู้ใช้ทั่วไปฝั่งเว็บหลัก (LINE Login: elderly | caregiver เท่านั้น)
 */
export async function getCurrentUser(): Promise<UserRecord | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  if (!session) return null;

  try {
    const pool = await getPool();
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT id, line_user_id, username, display_name, picture_url, phone, role, is_onboarded,
              family_code, blood_type, chronic_note, is_active, created_at, updated_at
       FROM users
       WHERE id = ? AND is_active = 1 AND role IN ('elderly', 'caregiver')
       LIMIT 1`,
      [session.userId]
    );

    if (rows.length === 0) return null;
    return rows[0] as UserRecord;
  } catch {
    const store = getFallbackStore();
    return (
      store.users.find(
        (u) =>
          u.id === session.userId &&
          u.is_active === 1 &&
          (u.role === "elderly" || u.role === "caregiver")
      ) || null
    );
  }
}

/**
 * อ่านข้อมูลผู้ดูแลระบบหลังบ้าน (/admin: Username/Password เท่านั้น)
 */
export async function getCurrentAdmin(): Promise<UserRecord | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  if (!session || session.role !== "admin") return null;

  try {
    const pool = await getPool();
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT id, line_user_id, username, display_name, picture_url, phone, role, is_onboarded,
              family_code, blood_type, chronic_note, is_active, created_at, updated_at
       FROM users
       WHERE id = ? AND is_active = 1 AND role = 'admin'
       LIMIT 1`,
      [session.userId]
    );

    if (rows.length === 0) return null;
    return rows[0] as UserRecord;
  } catch {
    const store = getFallbackStore();
    return (
      store.users.find(
        (u) => u.id === session.userId && u.is_active === 1 && u.role === "admin"
      ) || null
    );
  }
}
