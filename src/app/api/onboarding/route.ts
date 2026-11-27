import { NextResponse, type NextRequest } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { generateUniqueFamilyCode, getPool } from "@/lib/db";
import { getFallbackStore } from "@/lib/fallback-store";
import { getHomeForRole } from "@/lib/rbac";
import { createSessionToken, getCurrentUser, SESSION_COOKIE_NAME } from "@/lib/session";
import type { DbRole } from "@/lib/types";

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "กรุณาเข้าสู่ระบบก่อน" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      role?: "elderly" | "caregiver";
      displayName?: string;
      phone?: string;
      bloodType?: string;
      chronicNote?: string;
      elderlyFamilyCode?: string;
      relationship?: string;
    };

    const chosenRole: DbRole = body.role === "caregiver" ? "caregiver" : "elderly";
    const displayName = (body.displayName || user.display_name).trim();
    const phone = body.phone?.trim() || null;
    const bloodType = body.bloodType?.trim() || null;
    const chronicNote = body.chronicNote?.trim() || null;
    let linkedElderlyName: string | null = null;

    try {
      const pool = await getPool();
      let familyCode = user.family_code;
      if (chosenRole === "elderly" && !familyCode) {
        familyCode = await generateUniqueFamilyCode();
      }

      await pool.execute(
        `UPDATE users
         SET display_name = ?, phone = ?, role = ?, is_onboarded = 1,
             family_code = ?, blood_type = ?, chronic_note = ?
         WHERE id = ?`,
        [displayName, phone, chosenRole, familyCode, bloodType, chronicNote, user.id]
      );

      if (chosenRole === "caregiver" && body.elderlyFamilyCode?.trim()) {
        const code = body.elderlyFamilyCode.trim();
        const [elderlyRows] = await pool.execute<RowDataPacket[]>(
          "SELECT id, display_name FROM users WHERE family_code = ? AND role = 'elderly' LIMIT 1",
          [code]
        );
        if (elderlyRows.length > 0) {
          await pool.execute(
            `INSERT INTO caregiver_links (elderly_id, caregiver_id, relationship)
             VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE relationship = VALUES(relationship)`,
            [elderlyRows[0].id, user.id, body.relationship?.trim() || "ลูกหลาน/ญาติ"]
          );
          linkedElderlyName = String(elderlyRows[0].display_name);
        }
      }
    } catch {
      const store = getFallbackStore();
      const target = store.users.find((u) => u.id === user.id);
      if (target) {
        target.display_name = displayName;
        target.phone = phone;
        target.role = chosenRole;
        target.is_onboarded = 1;
        target.blood_type = bloodType;
        target.chronic_note = chronicNote;
        if (chosenRole === "elderly" && !target.family_code) {
          target.family_code = String(Math.floor(100000 + Math.random() * 900000));
        }
      }
      if (chosenRole === "caregiver" && body.elderlyFamilyCode?.trim()) {
        const elderly = store.users.find(
          (u) => u.family_code === body.elderlyFamilyCode?.trim() && u.role === "elderly"
        );
        if (elderly) {
          const exists = store.links.find(
            (lk) => lk.elderly_id === elderly.id && lk.caregiver_id === user.id
          );
          if (!exists) {
            store.links.push({
              id: (store.links[store.links.length - 1]?.id || 0) + 1,
              elderly_id: elderly.id,
              caregiver_id: user.id,
              relationship: body.relationship?.trim() || "ลูกหลาน/ญาติ",
              created_at: new Date().toISOString().slice(0, 19).replace("T", " "),
            });
          }
          linkedElderlyName = elderly.display_name;
        }
      }
    }

    const token = await createSessionToken({ userId: user.id, role: chosenRole });
    const response = NextResponse.json({
      ok: true,
      redirectTo: getHomeForRole(chosenRole),
      linkedElderlyName,
    });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 14,
    });
    return response;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to save onboarding";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
