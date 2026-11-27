import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getEnv } from "@/lib/env";
import { buildLineLoginAuthorizeUrl } from "@/lib/line";

function resolvePublicOrigin(request: NextRequest): string {
  const fwdHost = request.headers.get("x-forwarded-host");
  const fwdProto = request.headers.get("x-forwarded-proto") || "https";
  if (fwdHost) {
    return `${fwdProto}://${fwdHost}`;
  }
  return request.nextUrl.origin;
}

export async function GET(request: NextRequest) {
  const channelId = getEnv("LINE_LOGIN_CHANNEL_ID");
  const channelSecret = getEnv("LINE_LOGIN_CHANNEL_SECRET");

  if (!channelId || !channelSecret) {
    return NextResponse.redirect(
      new URL(
        `/login?error=${encodeURIComponent(
          "ยังไม่ได้ใส่ LINE_LOGIN_CHANNEL_ID และ LINE_LOGIN_CHANNEL_SECRET ในไฟล์ .env.local"
        )}`,
        request.url
      )
    );
  }

  const state = crypto.randomBytes(16).toString("hex");
  const origin = resolvePublicOrigin(request);
  const authorizeUrl = buildLineLoginAuthorizeUrl(state, origin);

  const response = NextResponse.redirect(authorizeUrl);
  response.cookies.set("hs_line_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });

  return response;
}
