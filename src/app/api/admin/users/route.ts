import { NextResponse, type NextRequest } from "next/server";
import { generateUniqueFamilyCode, getPool } from "@/lib/db";
import { getFallbackStore } from "@/lib/fallback-store";
import { getCurrentAdmin } from "@/lib/session";
import type { UserRole } from "@/lib/types";

export async function PATCH(request: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json(
      { error: "สิทธิ์ RBAC ปฏิเสธ: เฉพาะผู้ดูแลระบบหลังบ้าน (Admin) เท่านั้นที่แก้ไขข้อมูลผู้ใช้ได้" },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as {
      userId?: number;
      role?: UserRole;
      isActive?: boolean;
    };

    const targetId = Number(body.userId);
    if (!targetId) {
      return NextResponse.json({ error: "Missing userId" }, { status: 400 });
    }

    if (typeof body.isActive === "boolean" && targetId === admin.id && !body.isActive) {
      return NextResponse.json(
        { error: "ไม่สามารถระงับบัญชี Admin ที่กำลังล็อกอินใช้งานอยู่ได้" },
        { status: 400 }
      );
    }

    try {
      const pool = await getPool();
      if (body.role && (body.role === "elderly" || body.role === "caregiver")) {
        if (body.role === "elderly") {
          const newCode = await generateUniqueFamilyCode();
          await pool.execute(
            "UPDATE users SET role = ?, family_code = COALESCE(family_code, ?) WHERE id = ? AND role != 'admin'",
            [body.role, newCode, targetId]
          );
        } else {
          await pool.execute(
            "UPDATE users SET role = ? WHERE id = ? AND role != 'admin'",
            [body.role, targetId]
          );
        }
      }

      if (typeof body.isActive === "boolean") {
        await pool.execute("UPDATE users SET is_active = ? WHERE id = ?", [
          body.isActive ? 1 : 0,
          targetId,
        ]);
      }
    } catch {
      const store = getFallbackStore();
      const target = store.users.find((u) => u.id === targetId);
      if (target) {
        if (
          body.role &&
          (body.role === "elderly" || body.role === "caregiver") &&
          target.role !== "admin"
        ) {
          target.role = body.role;
          if (body.role === "elderly" && !target.family_code) {
            target.family_code = String(Math.floor(100000 + Math.random() * 900000));
          }
        }
        if (typeof body.isActive === "boolean") {
          target.is_active = body.isActive ? 1 : 0;
        }
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to update user";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
