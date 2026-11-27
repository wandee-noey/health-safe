import { NextResponse, type NextRequest } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { generateUniqueFamilyCode, getPool } from "@/lib/db";
import { getFallbackStore } from "@/lib/fallback-store";
import { exchangeCodeForLineProfile } from "@/lib/line";
import { getHomeForRole } from "@/lib/rbac";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/lib/session";
import type { DbRole } from "@/lib/types";

function resolvePublicOrigin(request: NextRequest): string {
  const fwdHost = request.headers.get("x-forwarded-host");
  const fwdProto = request.headers.get("x-forwarded-proto") || "https";
  if (fwdHost) {
    return `${fwdProto}://${fwdHost}`;
  }
  return request.nextUrl.origin;
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const origin = resolvePublicOrigin(request);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");
  const savedState = request.cookies.get("hs_line_oauth_state")?.value;

  if (error) {
    return NextResponse.redirect(
      new URL(`/login?error=${encodeURIComponent(error)}`, request.url)
    );
  }

  if (!code || !state || !savedState || state !== savedState) {
    return NextResponse.redirect(
      new URL("/login?error=invalid_oauth_state", request.url)
    );
  }

  try {
    const profile = await exchangeCodeForLineProfile(code, origin);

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
          return NextResponse.redirect(
            new URL("/login?error=account_disabled", request.url)
          );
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
        role = "elderly";
        isOnboarded = 0;
      }
    } catch {
      // Fallback store when CAMPP MySQL password is not set yet
      const store = getFallbackStore();
      const existing = store.users.find((u) => u.line_user_id === profile.userId);
      if (existing) {
        if (!existing.is_active) {
          return NextResponse.redirect(
            new URL("/login?error=account_disabled", request.url)
          );
        }
        existing.display_name = profile.displayName;
        existing.picture_url = profile.pictureUrl || null;
        userId = existing.id;
        role = existing.role;
        isOnboarded = existing.is_onboarded;
      } else {
        const now = new Date().toISOString().slice(0, 19).replace("T", " ");
        userId = (store.users[store.users.length - 1]?.id || 0) + 1;
        const familyCode = String(Math.floor(100000 + Math.random() * 900000));
        store.users.push({
          id: userId,
          line_user_id: profile.userId,
          display_name: profile.displayName,
          picture_url: profile.pictureUrl || null,
          phone: null,
          role: "elderly",
          is_onboarded: 0,
          family_code: familyCode,
          blood_type: null,
          chronic_note: null,
          is_active: 1,
          created_at: now,
          updated_at: now,
        });
        role = "elderly";
        isOnboarded = 0;
      }
    }

    const sessionToken = await createSessionToken({ userId, role });
    const targetPath = isOnboarded ? getHomeForRole(role) : "/onboarding";

    const response = NextResponse.redirect(`${origin}${targetPath}`);
    response.cookies.delete("hs_line_oauth_state");
    response.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 14,
    });
    return response;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "line_callback_failed";
    return NextResponse.redirect(
      new URL(`/login?error=${encodeURIComponent(msg)}`, request.url)
    );
  }
}
