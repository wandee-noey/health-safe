import { NextResponse, type NextRequest } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getPool } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { ADMIN_SESSION_COOKIE_NAME, createSessionToken } from "@/lib/session";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      username?: string;
      password?: string;
    };

    const username = (body.username || "").trim();
    const password = body.password || "";

    if (!username || !password) {
      return NextResponse.json(
        { error: "กรุณากรอก Username และ Password ของผู้ดูแลระบบ" },
        { status: 400 }
      );
    }

    const pool = await getPool();
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT id, username, password_hash, display_name, role, is_active
       FROM users
       WHERE username = ? AND role = 'admin'
       LIMIT 1`,
      [username]
    );

    if (rows.length === 0) {
      return NextResponse.json(
        { error: "ชื่อผู้ใช้หรือรหัสผ่านผู้ดูแลระบบไม่ถูกต้อง" },
        { status: 401 }
      );
    }

    const admin = rows[0];
    if (Number(admin.is_active) !== 1) {
      return NextResponse.json(
        { error: "บัญชีผู้ดูแลระบบนี้ถูกระงับการใช้งาน" },
        { status: 403 }
      );
    }

    const valid = verifyPassword(password, admin.password_hash as string | null);
    if (!valid) {
      return NextResponse.json(
        { error: "ชื่อผู้ใช้หรือรหัสผ่านผู้ดูแลระบบไม่ถูกต้อง" },
        { status: 401 }
      );
    }

    const token = await createSessionToken({
      userId: Number(admin.id),
      role: "admin",
    });

    const res = NextResponse.json({
      ok: true,
      redirectTo: "/admin",
    });
    res.cookies.set(ADMIN_SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12,
    });
    return res;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการเข้าสู่ระบบ";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
