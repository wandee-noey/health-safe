import { NextResponse, type NextRequest } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getPool } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { getCurrentAdmin } from "@/lib/session";

export async function POST(request: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json(
      { error: "สิทธิ์ RBAC ปฏิเสธ: เฉพาะผู้ดูแลระบบหลังบ้านเท่านั้น" },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as {
      username?: string;
      password?: string;
      displayName?: string;
      phone?: string;
    };

    const username = (body.username || "").trim().toLowerCase();
    const password = body.password || "";
    const displayName = (body.displayName || "").trim();
    const phone = (body.phone || "").trim() || null;

    if (!username || username.length < 3) {
      return NextResponse.json(
        { error: "Username ต้องมีความยาวอย่างน้อย 3 ตัวอักษร" },
        { status: 400 }
      );
    }
    if (!password || password.length < 4) {
      return NextResponse.json(
        { error: "Password ต้องมีความยาวอย่างน้อย 4 ตัวอักษร" },
        { status: 400 }
      );
    }
    if (!displayName) {
      return NextResponse.json(
        { error: "กรุณาระบุชื่อ-นามสกุลผู้ดูแลระบบ" },
        { status: 400 }
      );
    }

    const pool = await getPool();
    const [exists] = await pool.execute<RowDataPacket[]>(
      "SELECT id FROM users WHERE username = ? LIMIT 1",
      [username]
    );
    if (exists.length > 0) {
      return NextResponse.json(
        { error: `Username "${username}" มีอยู่ในระบบแล้ว` },
        { status: 409 }
      );
    }

    await pool.execute(
      `INSERT INTO users (line_user_id, username, password_hash, display_name, phone, role, is_onboarded, is_active)
       VALUES (NULL, ?, ?, ?, ?, 'admin', 1, 1)`,
      [username, hashPassword(password), displayName, phone]
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create admin";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
