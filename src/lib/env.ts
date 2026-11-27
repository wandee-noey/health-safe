import fs from "node:fs";
import path from "node:path";

let cachedMtimeMs = 0;
let cachedMap: Record<string, string> = {};

function refreshEnvLocalMap(): Record<string, string> {
  try {
    const envPath = path.join(process.cwd(), ".env.local");
    if (!fs.existsSync(envPath)) return cachedMap;
    const stat = fs.statSync(envPath);
    if (stat.mtimeMs !== cachedMtimeMs) {
      const nextMap: Record<string, string> = {};
      const lines = fs.readFileSync(envPath, "utf8").split("\n");
      for (const raw of lines) {
        const line = raw.trim();
        if (!line || line.startsWith("#")) continue;
        const eqIdx = line.indexOf("=");
        if (eqIdx === -1) continue;
        const key = line.slice(0, eqIdx).trim();
        const val = line.slice(eqIdx + 1).trim();
        nextMap[key] = val;
      }
      cachedMap = nextMap;
      cachedMtimeMs = stat.mtimeMs;
    }
  } catch {
    // Ignore file read errors and fall back to process.env
  }
  return cachedMap;
}

export function getEnv(key: string, fallback = ""): string {
  const fileMap = refreshEnvLocalMap();
  const fromFile = fileMap[key];
  if (fromFile !== undefined && fromFile !== "") {
    return fromFile;
  }
  const fromProc = process.env[key];
  if (fromProc !== undefined && fromProc !== "") {
    return fromProc;
  }
  return fallback;
}

export function getLineConfigStatus() {
  const loginChannelId = getEnv("LINE_LOGIN_CHANNEL_ID");
  const loginChannelSecret = getEnv("LINE_LOGIN_CHANNEL_SECRET");
  const liffId = getEnv("NEXT_PUBLIC_LIFF_ID");
  const messagingAccessToken = getEnv("LINE_MESSAGING_CHANNEL_ACCESS_TOKEN");
  const messagingChannelSecret = getEnv("LINE_MESSAGING_CHANNEL_SECRET");
  const oaAddFriendUrl = getEnv("NEXT_PUBLIC_LINE_OA_ADD_FRIEND_URL");
  const appUrl = getEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000");

  return {
    appUrl,
    loginReady: Boolean(loginChannelId && loginChannelSecret),
    liffReady: Boolean(liffId),
    messagingPushReady: Boolean(messagingAccessToken),
    webhookReady: Boolean(messagingAccessToken && messagingChannelSecret),
    hasOaLink: Boolean(oaAddFriendUrl),
    liffId,
    oaAddFriendUrl,
    maskedLoginChannelId: loginChannelId
      ? `${loginChannelId.slice(0, 4)}••••${loginChannelId.slice(-2)}`
      : "",
    maskedMessagingToken: messagingAccessToken
      ? `${messagingAccessToken.slice(0, 8)}••••••••`
      : "",
  };
}
