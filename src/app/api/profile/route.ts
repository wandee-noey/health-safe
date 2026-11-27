import { NextResponse, type NextRequest } from "next/server";
import { generateUniqueFamilyCode, getPool } from "@/lib/db";
import { getHomeForRole } from "@/lib/rbac";
import { createSessionToken, getCurrentUser, SESSION_COOKIE_NAME } from "@/lib/session";
import type { UserRole } from "@/lib/types";

export async function PATCH(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "กรุณาเข้าสู่ระบบก่อน" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      displayName?: string;
      phone?: string;
      bloodType?: string;
      chronicNote?: string;
      role?: string;
    };

    if (body.role && body.role !== "elderly" && body.role !== "caregiver") {
      return NextResponse.json(
        { error: "สิทธิ์ RBAC ปฏิเสธ: ผู้ใช้ทั่วไปเลือกได้เฉพาะบทบาท ผู้สูงอายุ หรือ ลูกหลาน/ผู้ดูแล เท่านั้น" },
        { status: 403 }
      );
    }

    const nextRole: UserRole =
      body.role === "elderly" || body.role === "caregiver"
        ? body.role
        : (user.role as UserRole);

    const displayName = (body.displayName ?? user.display_name).trim() || user.display_name;
    const phone = body.phone !== undefined ? body.phone.trim() || null : user.phone;
    const bloodType =
      body.bloodType !== undefined ? body.bloodType.trim() || null : user.blood_type;
    const chronicNote =
      body.chronicNote !== undefined ? body.chronicNote.trim() || null : user.chronic_note;

    const pool = await getPool();
    let familyCode = user.family_code;
    if (nextRole === "elderly" && !familyCode) {
      familyCode = await generateUniqueFamilyCode();
    }

    await pool.execute(
      `UPDATE users
       SET display_name = ?, phone = ?, blood_type = ?, chronic_note = ?, role = ?, family_code = ?, is_onboarded = 1
       WHERE id = ?`,
      [displayName, phone, bloodType, chronicNote, nextRole, familyCode, user.id]
    );

    const token = await createSessionToken({
      userId: user.id,
      role: nextRole,
    });

    const res = NextResponse.json({
      ok: true,
      role: nextRole,
      redirectTo: getHomeForRole(nextRole),
    });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 14,
    });
    return res;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "บันทึกโปรไฟล์ไม่สำเร็จ";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
