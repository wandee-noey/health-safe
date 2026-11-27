import crypto from "node:crypto";
import type { RowDataPacket } from "mysql2/promise";
import { getPool } from "./db";
import { getEnv } from "./env";
import { getFallbackStore } from "./fallback-store";

export interface LineProfile {
  userId: string;
  displayName: string;
  pictureUrl?: string;
}

export function getLineEntryUrl(
  appUrl: string,
  fallbackPath = "/login",
  liffQuery?: string
): string {
  const liffId = getEnv("NEXT_PUBLIC_LIFF_ID");
  if (liffId) {
    return liffQuery
      ? `https://liff.line.me/${liffId}?${liffQuery}`
      : `https://liff.line.me/${liffId}`;
  }
  return `${appUrl.replace(/\/$/, "")}${fallbackPath}`;
}

export function buildLineLoginAuthorizeUrl(state: string, redirectOrigin?: string): string {
  const channelId = getEnv("LINE_LOGIN_CHANNEL_ID");
  const baseUrl = redirectOrigin || getEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000");
  const redirectUri = `${baseUrl.replace(/\/$/, "")}/api/auth/line/callback`;

  const params = new URLSearchParams({
    response_type: "code",
    client_id: channelId,
    redirect_uri: redirectUri,
    state,
    scope: "profile openid",
    bot_prompt: "aggressive", // ชวนผู้ใช้กดเพิ่มเพื่อน LINE OA ทันทีระหว่าง Login
  });

  return `https://access.line.me/oauth2/v2.1/authorize?${params.toString()}`;
}

export async function exchangeCodeForLineProfile(
  code: string,
  redirectOrigin?: string
): Promise<LineProfile> {
  const channelId = getEnv("LINE_LOGIN_CHANNEL_ID");
  const channelSecret = getEnv("LINE_LOGIN_CHANNEL_SECRET");
  const baseUrl = redirectOrigin || getEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000");
  const redirectUri = `${baseUrl.replace(/\/$/, "")}/api/auth/line/callback`;

  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri,
    client_id: channelId,
    client_secret: channelSecret,
  });

  const tokenRes = await fetch("https://api.line.me/oauth2/v2.1/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text();
    throw new Error(`LINE Token exchange failed (${tokenRes.status}): ${errText}`);
  }

  const tokenData = (await tokenRes.json()) as { access_token: string };
  return fetchLineProfileByAccessToken(tokenData.access_token);
}

export async function fetchLineProfileByAccessToken(
  accessToken: string
): Promise<LineProfile> {
  const profileRes = await fetch("https://api.line.me/v2/profile", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!profileRes.ok) {
    const errText = await profileRes.text();
    throw new Error(`LINE Profile fetch failed (${profileRes.status}): ${errText}`);
  }

  return (await profileRes.json()) as LineProfile;
}

export function verifyLineWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  const channelSecret = getEnv("LINE_MESSAGING_CHANNEL_SECRET");
  if (!channelSecret || !signatureHeader) return false;

  const expected = crypto
    .createHmac("SHA256", channelSecret)
    .update(rawBody)
    .digest("base64");

  try {
    return crypto.timingSafeEqual(
      Buffer.from(expected),
      Buffer.from(signatureHeader)
    );
  } catch {
    return false;
  }
}

export function isRealLineUserId(lineUserId: string | null | undefined): boolean {
  if (!lineUserId) return false;
  return /^U[0-9a-f]{32}$/i.test(lineUserId.trim());
}

export async function sendLinePushMessages(
  toLineUserId: string,
  messages: Record<string, unknown>[]
): Promise<{ sent: boolean; reason?: string }> {
  const accessToken = getEnv("LINE_MESSAGING_CHANNEL_ACCESS_TOKEN");
  if (!accessToken) {
    return { sent: false, reason: "ยังไม่ได้ตั้งค่า LINE_MESSAGING_CHANNEL_ACCESS_TOKEN" };
  }
  if (!isRealLineUserId(toLineUserId)) {
    return { sent: false, reason: "บัญชีผู้รับเป็นบัญชีจำลอง (Demo) ไม่ใช่ LINE User ID จริง" };
  }

  const res = await fetch("https://api.line.me/v2/bot/message/push", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      to: toLineUserId,
      messages,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    return { sent: false, reason: `LINE API ${res.status}: ${errText}` };
  }

  return { sent: true };
}

export async function replyLineMessages(
  replyToken: string,
  messages: Record<string, unknown>[]
): Promise<boolean> {
  const accessToken = getEnv("LINE_MESSAGING_CHANNEL_ACCESS_TOKEN");
  if (!accessToken || !replyToken) return false;

  const res = await fetch("https://api.line.me/v2/bot/message/reply", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      replyToken,
      messages,
    }),
  });
  return res.ok;
}

export function buildHealthReportFlexMessage(params: {
  elderlyName: string;
  elderlyPhone?: string | null;
  status: "good" | "unwell";
  symptoms?: string | null;
  systolic?: number | null;
  diastolic?: number | null;
  note?: string | null;
  timestampText: string;
  appUrl: string;
}): Record<string, unknown> {
  const isGood = params.status === "good";
  const headerColor = isGood ? "#059669" : "#D97706";
  const badgeText = isGood ? "รายงานสุขภาพ: สบายดี" : "รายงานสุขภาพ: รู้สึกไม่ค่อยสบาย";
  const bpText =
    params.systolic && params.diastolic
      ? `${params.systolic}/${params.diastolic} mmHg`
      : "ไม่ได้ระบุ";

  const bodyContents: Record<string, unknown>[] = [
    {
      type: "text",
      text: params.elderlyName,
      weight: "bold",
      size: "lg",
      color: "#11241D",
    },
    {
      type: "text",
      text: `เวลา: ${params.timestampText}`,
      size: "xs",
      color: "#5F746C",
      margin: "xs",
    },
    {
      type: "separator",
      margin: "md",
    },
    {
      type: "box",
      layout: "vertical",
      margin: "md",
      spacing: "sm",
      contents: [
        {
          type: "box",
          layout: "baseline",
          spacing: "sm",
          contents: [
            { type: "text", text: "สถานะ", color: "#5F746C", size: "sm", flex: 2 },
            {
              type: "text",
              text: isGood ? "วันนี้สบายดี ปกติ" : params.symptoms || "รู้สึกไม่ค่อยสบาย",
              wrap: true,
              color: isGood ? "#059669" : "#B45309",
              weight: "bold",
              size: "sm",
              flex: 4,
            },
          ],
        },
        {
          type: "box",
          layout: "baseline",
          spacing: "sm",
          contents: [
            { type: "text", text: "ความดัน", color: "#5F746C", size: "sm", flex: 2 },
            { type: "text", text: bpText, wrap: true, color: "#11241D", size: "sm", flex: 4 },
          ],
        },
      ],
    },
  ];

  if (params.note) {
    bodyContents.push({
      type: "text",
      text: `หมายเหตุ: ${params.note}`,
      wrap: true,
      size: "sm",
      color: "#334155",
      margin: "md",
    });
  }

  return {
    type: "flex",
    altText: `[Health Safe] ${params.elderlyName} - ${badgeText}`,
    contents: {
      type: "bubble",
      header: {
        type: "box",
        layout: "vertical",
        backgroundColor: headerColor,
        paddingAll: "14px",
        contents: [
          {
            type: "text",
            text: "HEALTH SAFE • รายงานประจำวัน",
            color: "#FFFFFFCC",
            size: "xxs",
            weight: "bold",
          },
          {
            type: "text",
            text: badgeText,
            color: "#FFFFFF",
            size: "md",
            weight: "bold",
            margin: "xs",
          },
        ],
      },
      body: {
        type: "box",
        layout: "vertical",
        contents: bodyContents,
      },
      footer: {
        type: "box",
        layout: "vertical",
        spacing: "sm",
        contents: [
          {
            type: "button",
            style: "primary",
            color: headerColor,
            height: "sm",
            action: {
              type: "uri",
              label: "ดูรายละเอียดบนเว็บ Health Safe",
              uri: getLineEntryUrl(params.appUrl, "/caregiver"),
            },
          },
        ],
      },
    },
  };
}

export function buildBloodPressurePromptFlexMessage(
  appUrl: string
): Record<string, unknown> {
  const bpFormUrl = getLineEntryUrl(appUrl, "/elderly?focus=bp", "focus=bp");

  return {
    type: "flex",
    altText: "วิธีบันทึกความดันโลหิตผ่าน LINE OA หรือเปิดฟอร์มกรอกความดัน",
    contents: {
      type: "bubble",
      header: {
        type: "box",
        layout: "vertical",
        backgroundColor: "#E11D48",
        paddingAll: "14px",
        contents: [
          {
            type: "text",
            text: "HEALTH SAFE • บันทึกความดันโลหิต",
            color: "#FFFFFFCC",
            size: "xxs",
            weight: "bold",
          },
          {
            type: "text",
            text: "เลือกวิธีกรอกความดันได้เลยครับ",
            color: "#FFFFFF",
            size: "md",
            weight: "bold",
            margin: "xs",
          },
        ],
      },
      body: {
        type: "box",
        layout: "vertical",
        spacing: "md",
        contents: [
          {
            type: "box",
            layout: "vertical",
            backgroundColor: "#FFF1F2",
            cornerRadius: "10px",
            paddingAll: "12px",
            spacing: "xs",
            contents: [
              {
                type: "text",
                text: "1) พิมพ์ส่งในแชทนี้ได้เลย",
                weight: "bold",
                size: "sm",
                color: "#881337",
              },
              {
                type: "text",
                text: "พิมพ์ตัวบน/ตัวล่าง เช่น 120/80 หรือ ความดัน 125/82 แล้วส่ง ระบบจะบันทึกและแจ้งลูกหลานทันที",
                wrap: true,
                size: "xs",
                color: "#4C0519",
              },
            ],
          },
          {
            type: "text",
            text: "2) หรือกดปุ่มด้านล่างเพื่อเปิดหน้าฟอร์มกรอกความดันบนเว็บ (LIFF)",
            wrap: true,
            size: "xs",
            color: "#475569",
          },
        ],
      },
      footer: {
        type: "box",
        layout: "vertical",
        spacing: "sm",
        contents: [
          {
            type: "button",
            style: "primary",
            color: "#E11D48",
            height: "sm",
            action: {
              type: "uri",
              label: "เปิดฟอร์มกรอกความดันโลหิต",
              uri: bpFormUrl,
            },
          },
        ],
      },
    },
  };
}

export function buildSosAlertFlexMessage(params: {
  sosId: number;
  elderlyName: string;
  elderlyPhone?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  message?: string | null;
  timestampText: string;
  appUrl: string;
}): Record<string, unknown> {
  const hasGps =
    params.latitude !== null &&
    params.latitude !== undefined &&
    params.longitude !== null &&
    params.longitude !== undefined;
  const mapUrl = hasGps
    ? `https://www.google.com/maps?q=${params.latitude},${params.longitude}`
    : null;

  const footerButtons: Record<string, unknown>[] = [
    {
      type: "button",
      style: "primary",
      color: "#DC2626",
      height: "sm",
      action: {
        type: "postback",
        label: "กดรับเรื่องช่วยเหลือทันที",
        data: `action=ack_sos&sosId=${params.sosId}`,
        displayText: `รับเรื่องช่วยเหลือ ${params.elderlyName} แล้ว`,
      },
    },
  ];

  if (mapUrl) {
    footerButtons.push({
      type: "button",
      style: "secondary",
      height: "sm",
      action: {
        type: "uri",
        label: "เปิดพิกัด Google Maps",
        uri: mapUrl,
      },
    });
  }

  footerButtons.push({
    type: "button",
    style: "link",
    height: "sm",
    action: {
      type: "uri",
      label: "เปิดหน้าจอผู้ดูแลบนเว็บ",
      uri: getLineEntryUrl(params.appUrl, "/caregiver"),
    },
  });

  return {
    type: "flex",
    altText: `🚨 [ฉุกเฉิน SOS] ${params.elderlyName} ขอความช่วยเหลือด่วน!`,
    contents: {
      type: "bubble",
      header: {
        type: "box",
        layout: "vertical",
        backgroundColor: "#DC2626",
        paddingAll: "16px",
        contents: [
          {
            type: "text",
            text: "🚨 HEALTH SAFE EMERGENCY SOS",
            color: "#FEE2E2",
            size: "xs",
            weight: "bold",
          },
          {
            type: "text",
            text: "ขอความช่วยเหลือฉุกเฉินด่วน!",
            color: "#FFFFFF",
            size: "lg",
            weight: "bold",
            margin: "xs",
          },
        ],
      },
      body: {
        type: "box",
        layout: "vertical",
        spacing: "sm",
        contents: [
          {
            type: "text",
            text: params.elderlyName,
            weight: "bold",
            size: "xl",
            color: "#991B1B",
          },
          {
            type: "text",
            text: `เบอร์ติดต่อ: ${params.elderlyPhone || "ไม่ระบุ"}`,
            size: "sm",
            color: "#334155",
          },
          {
            type: "text",
            text: `เวลาแจ้งเหตุ: ${params.timestampText}`,
            size: "xs",
            color: "#64748B",
          },
          {
            type: "separator",
            margin: "md",
          },
          {
            type: "text",
            text: params.message || "กดปุ่มฉุกเฉิน SOS ต้องการความช่วยเหลือเร่งด่วน",
            wrap: true,
            size: "sm",
            weight: "bold",
            color: "#1E293B",
            margin: "md",
          },
          {
            type: "text",
            text: hasGps
              ? `พิกัด GPS: ${Number(params.latitude).toFixed(5)}, ${Number(
                  params.longitude
                ).toFixed(5)}`
              : "พิกัด GPS: ไม่ได้แนบตำแหน่ง",
            size: "xs",
            color: "#475569",
            margin: "sm",
          },
        ],
      },
      footer: {
        type: "box",
        layout: "vertical",
        spacing: "sm",
        contents: footerButtons,
      },
    },
  };
}

export async function notifyCaregiversForElderly(
  elderlyId: number,
  messages: Record<string, unknown>[]
): Promise<{ totalCaregivers: number; pushedCount: number; details: string[] }> {
  let caregivers: { display_name: string; line_user_id: string }[] = [];

  try {
    const pool = await getPool();
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT u.display_name, u.line_user_id
       FROM caregiver_links cl
       INNER JOIN users u ON u.id = cl.caregiver_id
       WHERE cl.elderly_id = ? AND u.is_active = 1 AND u.line_user_id IS NOT NULL`,
      [elderlyId]
    );
    caregivers = rows.map((r) => ({
      display_name: String(r.display_name),
      line_user_id: String(r.line_user_id),
    }));
  } catch {
    const store = getFallbackStore();
    caregivers = store.links
      .filter((lk) => lk.elderly_id === elderlyId)
      .map((lk) => store.users.find((u) => u.id === lk.caregiver_id))
      .filter(
        (u): u is NonNullable<typeof u> & { line_user_id: string } =>
          Boolean(u && u.is_active && u.line_user_id)
      )
      .map((u) => ({
        display_name: u.display_name,
        line_user_id: u.line_user_id,
      }));
  }

  let pushedCount = 0;
  const details: string[] = [];

  for (const cg of caregivers) {
    const res = await sendLinePushMessages(cg.line_user_id, messages);
    if (res.sent) {
      pushedCount++;
      details.push(`ส่ง LINE แจ้งเตือนถึง ${cg.display_name} สำเร็จ`);
    } else {
      details.push(`${cg.display_name}: ${res.reason}`);
    }
  }

  return {
    totalCaregivers: caregivers.length,
    pushedCount,
    details,
  };
}
