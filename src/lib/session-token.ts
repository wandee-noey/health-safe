import type { DbRole } from "./types";

export const SESSION_COOKIE_NAME = "hs_session";
export const ADMIN_SESSION_COOKIE_NAME = "hs_admin_session";

export interface SessionPayload {
  userId: number;
  role: DbRole;
  iat: number;
}

function getSecretKeyBytes(): BufferSource {
  const secret =
    process.env.SESSION_SECRET || "health-safe-dit205-rbac-secret-2026";
  return new TextEncoder().encode(secret) as unknown as BufferSource;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + "=".repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function signData(data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    getSecretKeyBytes(),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(data)
  );
  return toBase64Url(new Uint8Array(sig));
}

export async function createSessionToken(payload: {
  userId: number;
  role: DbRole;
}): Promise<string> {
  const fullPayload: SessionPayload = {
    userId: payload.userId,
    role: payload.role,
    iat: Date.now(),
  };
  const encodedPayload = toBase64Url(
    new TextEncoder().encode(JSON.stringify(fullPayload))
  );
  const signature = await signData(encodedPayload);
  return `${encodedPayload}.${signature}`;
}

export async function verifySessionToken(
  token: string | undefined | null
): Promise<SessionPayload | null> {
  if (!token || !token.includes(".")) return null;
  const [encodedPayload, signature] = token.split(".");
  if (!encodedPayload || !signature) return null;

  try {
    const expectedSig = await signData(encodedPayload);
    if (expectedSig !== signature) return null;
    const json = new TextDecoder().decode(fromBase64Url(encodedPayload));
    const parsed = JSON.parse(json) as SessionPayload;
    if (!parsed.userId || !parsed.role) return null;
    return parsed;
  } catch {
    return null;
  }
}
