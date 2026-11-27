import { NextResponse, type NextRequest } from "next/server";
import {
  ADMIN_SESSION_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "./lib/session-token";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Backoffice Admin Zone (/admin/* except /admin/login)
  if (pathname.startsWith("/admin")) {
    if (pathname === "/admin/login") {
      return NextResponse.next();
    }
    const adminToken = request.cookies.get(ADMIN_SESSION_COOKIE_NAME)?.value;
    const adminSession = await verifySessionToken(adminToken);

    if (!adminSession || adminSession.role !== "admin") {
      const adminLoginUrl = new URL("/admin/login", request.url);
      adminLoginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(adminLoginUrl);
    }
    return NextResponse.next();
  }

  // 2. Consumer User Zone (/elderly, /caregiver, /onboarding, /profile)
  const isProtectedUserPage =
    pathname.startsWith("/elderly") ||
    pathname.startsWith("/caregiver") ||
    pathname.startsWith("/onboarding") ||
    pathname.startsWith("/profile");

  if (!isProtectedUserPage) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  if (!session || (session.role !== "elderly" && session.role !== "caregiver")) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/elderly/:path*",
    "/caregiver/:path*",
    "/onboarding/:path*",
    "/profile/:path*",
    "/admin/:path*",
  ],
};
