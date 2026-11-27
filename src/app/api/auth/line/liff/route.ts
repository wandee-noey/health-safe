import { NextResponse, type NextRequest } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { generateUniqueFamilyCode, getPool } from "@/lib/db";
import { getFallbackStore } from "@/lib/fallback-store";
import { fetchLineProfileByAccessToken } from "@/lib/line";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/lib/session";
import type { DbRole } from "@/lib/types";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { accessToken?: string };
    if (!body.accessToken) {
      return NextResponse.json({ error: "Missing LIFF accessToken" }, { status: 400 });
    }

    const profile = await fetchLineProfileByAccessToken(body.accessToken);

    let userId: number;
    let role: DbRole = "elderly";
    let isOnboarded = 0;

    try {
      const pool = await getPool();
      const [existing] = await pool.execute<RowDataPacket[]>(
        "SELECT id, role, is_onboarded, is_active FROM users WHERE line_user_id = ? LIMIT 1",
        [profile.userId]
      );

      if (existing.length > 0) {
        const user = existing[0];
        if (!user.is_active) {
          return NextResponse.json({ error: "บัญชีนี้ถูกระงับการใช้งาน" }, { status: 403 });
        }
        userId = Number(user.id);
        role = user.role as DbRole;
        isOnboarded = Number(user.is_onboarded);
        await pool.execute(
          "UPDATE users SET display_name = ?, picture_url = ? WHERE id = ?",
          [profile.displayName, profile.pictureUrl || null, userId]
        );
      } else {
        const familyCode = await generateUniqueFamilyCode();
        const [inserted] = await pool.execute<ResultSetHeader>(
          `INSERT INTO users (line_user_id, display_name, picture_url, role, is_onboarded, family_code)
           VALUES (?, ?, ?, 'elderly', 0, ?)`,
          [profile.userId, profile.displayName, profile.pictureUrl || null, familyCode]
        );
        userId = inserted.insertId;
      }
    } catch {
      const store = getFallbackStore();
      const existing = store.users.find((u) => u.line_user_id === profile.userId);
      if (existing) {
        existing.display_name = profile.displayName;
        existing.picture_url = profile.pictureUrl || null;
        userId = existing.id;
        role = existing.role;
        isOnboarded = existing.is_onboarded;
      } else {
        const now = new Date().toISOString().slice(0, 19).replace("T", " ");
        userId = (store.users[store.users.length - 1]?.id || 0) + 1;
        store.users.push({
          id: userId,
          line_user_id: profile.userId,
          display_name: profile.displayName,
          picture_url: profile.pictureUrl || null,
          phone: null,
          role: "elderly",
          is_onboarded: 0,
          family_code: String(Math.floor(100000 + Math.random() * 900000)),
          blood_type: null,
          chronic_note: null,
          is_active: 1,
          created_at: now,
          updated_at: now,
        });
      }
    }

    const sessionToken = await createSessionToken({ userId, role });
    const response = NextResponse.json({
      ok: true,
      userId,
      role,
      isOnboarded: Boolean(isOnboarded),
      displayName: profile.displayName,
    });
    response.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 14,
    });
    return response;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "LIFF login failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
