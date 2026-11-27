import { NextResponse, type NextRequest } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { generateUniqueFamilyCode, getPool } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { parseBloodPressureMessage } from "@/lib/blood-pressure";
import {
  buildBloodPressurePromptFlexMessage,
  buildHealthReportFlexMessage,
  buildSosAlertFlexMessage,
  getLineEntryUrl,
  notifyCaregiversForElderly,
  replyLineMessages,
  sendLinePushMessages,
  verifyLineWebhookSignature,
} from "@/lib/line";

interface LineWebhookEvent {
  type: string;
  replyToken?: string;
  source?: {
    type: string;
    userId?: string;
  };
  message?: {
    type: string;
    text?: string;
    latitude?: number;
    longitude?: number;
    address?: string;
  };
  postback?: {
    data?: string;
  };
}

function quickReplyItems(appUrl: string) {
  return {
    items: [
      {
        type: "action",
        action: { type: "message", label: "💚 วันนี้สบายดี", text: "สบายดี" },
      },
      {
        type: "action",
        action: { type: "message", label: "💛 รู้สึกไม่ค่อยสบาย", text: "ไม่สบาย" },
      },
      {
        type: "action",
        action: { type: "message", label: "🩺 กรอกความดันในแชท", text: "บันทึกความดัน" },
      },
      {
        type: "action",
        action: {
          type: "uri",
          label: "📋 เปิดฟอร์มความดัน",
          uri: getLineEntryUrl(appUrl, "/elderly?focus=bp", "focus=bp"),
        },
      },
      {
        type: "action",
        action: { type: "message", label: "🚨 ขอความช่วยเหลือ SOS", text: "SOS" },
      },
      {
        type: "action",
        action: { type: "location", label: "📍 ส่งพิกัดฉุกเฉิน GPS" },
      },
      {
        type: "action",
        action: { type: "message", label: "🔑 ดูรหัสครอบครัว 6 หลัก", text: "รหัส" },
      },
      {
        type: "action",
        action: {
          type: "uri",
          label: "🌐 เปิดหน้าเว็บเต็ม",
          uri: getLineEntryUrl(appUrl, "/login"),
        },
      },
    ],
  };
}

async function fetchBotUserProfile(lineUserId: string): Promise<{
  displayName: string;
  pictureUrl: string | null;
}> {
  const token = getEnv("LINE_MESSAGING_CHANNEL_ACCESS_TOKEN");
  try {
    const res = await fetch(
      `https://api.line.me/v2/bot/profile/${encodeURIComponent(lineUserId)}`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    if (res.ok) {
      const data = (await res.json()) as {
        displayName?: string;
        pictureUrl?: string;
      };
      return {
        displayName: data.displayName || "ผู้ใช้งาน LINE",
        pictureUrl: data.pictureUrl || null,
      };
    }
  } catch {
    // ignore
  }
  return { displayName: "ผู้ใช้งาน LINE", pictureUrl: null };
}

async function ensureLineUserInDb(lineUserId: string) {
  const pool = await getPool();
  const [rows] = await pool.execute<RowDataPacket[]>(
    "SELECT id, display_name, phone, role, family_code FROM users WHERE line_user_id = ? LIMIT 1",
    [lineUserId]
  );
  if (rows.length > 0) {
    return rows[0];
  }

  const profile = await fetchBotUserProfile(lineUserId);
  const familyCode = await generateUniqueFamilyCode();
  const [ins] = await pool.execute<ResultSetHeader>(
    `INSERT INTO users (line_user_id, display_name, picture_url, role, is_onboarded, family_code)
     VALUES (?, ?, ?, 'elderly', 1, ?)`,
    [lineUserId, profile.displayName, profile.pictureUrl, familyCode]
  );

  return {
    id: ins.insertId,
    display_name: profile.displayName,
    phone: null,
    role: "elderly",
    family_code: familyCode,
  };
}

export async function GET() {
  return NextResponse.json({ ok: true, service: "Health Safe LINE Webhook" });
}

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const sig = request.headers.get("x-line-signature");

  const hasSecret = Boolean(getEnv("LINE_MESSAGING_CHANNEL_SECRET"));
  if (hasSecret && !verifyLineWebhookSignature(rawBody, sig)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  try {
    const payload = JSON.parse(rawBody) as { events?: LineWebhookEvent[] };
    const events = payload.events || [];
    if (events.length === 0) {
      return NextResponse.json({ ok: true });
    }
    const pool = await getPool();
    const appUrl = getEnv("NEXT_PUBLIC_APP_URL", request.nextUrl.origin);

    for (const event of events) {
      const lineUserId = event.source?.userId;
      if (!lineUserId) continue;

      const user = await ensureLineUserInDb(lineUserId);

      if (event.type === "follow" && event.replyToken) {
        await replyLineMessages(event.replyToken, [
          {
            type: "text",
            text: `สวัสดีครับคุณ ${user.display_name} ยินดีต้อนรับสู่ Health Safe 💚\n\nใช้งานได้ทั้ง 2 ช่องทาง:\n1️⃣ กดปุ่มเมนูด้านล่างแชท LINE นี้เพื่อรายงานสุขภาพหรือขอความช่วยเหลือได้ทันที\n2️⃣ หรือเข้าใช้งานผ่านหน้าเว็บ: ${appUrl}\n\n🔑 รหัสครอบครัว 6 หลักของคุณคือ: ${user.family_code}\n(ส่งรหัสนี้ให้ลูกหลานผูกดูแลในหน้าผู้ดูแลได้เลยครับ)`,
            quickReply: quickReplyItems(appUrl),
          },
        ]);
        continue;
      }

      // Caregiver taps "กดรับเรื่องช่วยเหลือทันที" inside LINE Flex Message card
      if (event.type === "postback" && event.postback?.data) {
        const params = new URLSearchParams(event.postback.data);
        if (params.get("action") === "ack_sos") {
          const sosId = Number(params.get("sosId"));
          if (sosId) {
            await pool.execute(
              `UPDATE sos_alerts
               SET status = 'acknowledged', acknowledged_by = ?, acknowledged_at = NOW()
               WHERE id = ? AND status = 'pending'`,
              [user.id, sosId]
            );

            const [sosInfo] = await pool.execute<RowDataPacket[]>(
              `SELECT u.display_name, u.line_user_id
               FROM sos_alerts sa
               INNER JOIN users u ON u.id = sa.elderly_id
               WHERE sa.id = ? LIMIT 1`,
              [sosId]
            );

            if (sosInfo[0]) {
              await sendLinePushMessages(String(sosInfo[0].line_user_id), [
                {
                  type: "text",
                  text: `💚 อุ่นใจได้ครับ! คุณ ${user.display_name} กดรับเรื่องผ่าน LINE แล้ว และกำลังติดต่อเข้าช่วยเหลือครับ`,
                },
              ]);
            }

            if (event.replyToken) {
              await replyLineMessages(event.replyToken, [
                {
                  type: "text",
                  text: `✅ บันทึกรับเรื่องเคสฉุกเฉิน #${sosId} ลงฐานข้อมูล MySQL เรียบร้อย และแจ้งกลับไปยังผู้สูงอายุแล้วครับ`,
                },
              ]);
            }
          }
        }
        continue;
      }

      // Handle GPS Location shared directly inside LINE chat -> Emergency SOS with exact map!
      if (event.type === "message" && event.message?.type === "location" && event.replyToken) {
        if (user.role !== "elderly") {
          await replyLineMessages(event.replyToken, [
            {
              type: "text",
              text: `🔒 สิทธิ์ RBAC: บัญชีของคุณอยู่ในบทบาทผู้ดูแล (${user.role}) จึงไม่สามารถกดแจ้งเหตุฉุกเฉินแทนผู้สูงอายุได้ครับ\nเข้าดูแดชบอร์ดผู้ดูแลได้ที่: ${appUrl}/caregiver`,
            },
          ]);
          continue;
        }
        const lat = event.message.latitude ?? null;
        const lng = event.message.longitude ?? null;
        const addr = event.message.address
          ? `ขอความช่วยเหลือฉุกเฉิน ณ ${event.message.address}`
          : "ส่งตำแหน่งพิกัดฉุกเฉิน SOS ผ่านแอป LINE";

        const [ins] = await pool.execute<ResultSetHeader>(
          `INSERT INTO sos_alerts (elderly_id, status, latitude, longitude, message, source, line_notified)
           VALUES (?, 'pending', ?, ?, ?, 'line_chat', 0)`,
          [user.id, lat, lng, addr]
        );
        const timestampText = new Date().toLocaleString("th-TH", {
          dateStyle: "medium",
          timeStyle: "short",
        });
        const flex = buildSosAlertFlexMessage({
          sosId: ins.insertId,
          elderlyName: String(user.display_name),
          elderlyPhone: user.phone ? String(user.phone) : null,
          latitude: lat,
          longitude: lng,
          message: addr,
          timestampText,
          appUrl,
        });
        const notifyRes = await notifyCaregiversForElderly(Number(user.id), [flex]);
        if (notifyRes.pushedCount > 0) {
          await pool.execute("UPDATE sos_alerts SET line_notified = 1 WHERE id = ?", [
            ins.insertId,
          ]);
        }

        await replyLineMessages(event.replyToken, [
          {
            type: "text",
            text: `🚨 บันทึกพิกัดฉุกเฉินลงระบบและส่งแผนที่ Google Maps แจ้งผู้ดูแล (${notifyRes.pushedCount}/${notifyRes.totalCaregivers} คน) เรียบร้อยแล้วครับ!`,
            quickReply: quickReplyItems(appUrl),
          },
        ]);
        continue;
      }

      // Handle Rich Menu / Chat Text Actions
      if (event.type === "message" && event.message?.type === "text" && event.replyToken) {
        const text = (event.message.text || "").trim();

        if (text === "รหัส" || text === "โปรไฟล์") {
          const roleText =
            user.role === "elderly"
              ? "ผู้สูงอายุ (Elderly)"
              : user.role === "caregiver"
              ? "ญาติ/ผู้ดูแล (Caregiver)"
              : "ผู้ดูแลระบบ (Admin)";
          const msg =
            user.role === "elderly"
              ? `👤 ชื่อ: ${user.display_name}\nบทบาท: ${roleText}\n🔑 รหัสครอบครัว 6 หลัก: ${user.family_code}\n(ให้ลูกหลานนำรหัสนี้ไปผูกในหน้าผู้ดูแลบนเว็บได้เลยครับ)`
              : `👤 ชื่อ: ${user.display_name}\nบทบาท: ${roleText}\nเข้าดูแดชบอร์ดบนเว็บ: ${appUrl}`;
          await replyLineMessages(event.replyToken, [
            { type: "text", text: msg, quickReply: quickReplyItems(appUrl) },
          ]);
          continue;
        }

        const bpResult = parseBloodPressureMessage(text);
        if (bpResult.kind === "prompt") {
          await replyLineMessages(event.replyToken, [
            {
              ...buildBloodPressurePromptFlexMessage(appUrl),
              quickReply: quickReplyItems(appUrl),
            },
          ]);
          continue;
        }

        if (bpResult.kind === "invalid_range") {
          await replyLineMessages(event.replyToken, [
            {
              type: "text",
              text: `⚠️ ${bpResult.reason}\n\nลองพิมพ์ใหม่อีกครั้ง เช่น "120/80" หรือ "ความดัน 125/82" หรือกดปุ่มด้านล่างเพื่อกรอกผ่านหน้าฟอร์มได้เลยครับ`,
              quickReply: quickReplyItems(appUrl),
            },
          ]);
          continue;
        }

        if (bpResult.kind === "reading") {
          if (user.role !== "elderly") {
            await replyLineMessages(event.replyToken, [
              {
                type: "text",
                text: `🔒 สิทธิ์ RBAC: การบันทึกค่าความดันโลหิตใช้ได้เฉพาะบทบาทผู้สูงอายุ (Elderly) ครับ\nเข้าดูแดชบอร์ดผู้ดูแลได้ที่: ${appUrl}/caregiver`,
              },
            ]);
            continue;
          }

          const [ins] = await pool.execute<ResultSetHeader>(
            `INSERT INTO health_logs (elderly_id, status, symptoms, systolic, diastolic, note, source, line_notified)
             VALUES (?, ?, ?, ?, ?, ?, 'line_chat', 0)`,
            [
              user.id,
              bpResult.status,
              bpResult.symptoms,
              bpResult.systolic,
              bpResult.diastolic,
              bpResult.note,
            ]
          );

          const timestampText = new Date().toLocaleString("th-TH", {
            dateStyle: "medium",
            timeStyle: "short",
          });
          const flex = buildHealthReportFlexMessage({
            elderlyName: String(user.display_name),
            elderlyPhone: user.phone ? String(user.phone) : null,
            status: bpResult.status,
            symptoms: bpResult.symptoms,
            systolic: bpResult.systolic,
            diastolic: bpResult.diastolic,
            note: bpResult.note,
            timestampText,
            appUrl,
          });
          const notifyRes = await notifyCaregiversForElderly(Number(user.id), [flex]);
          if (notifyRes.pushedCount > 0) {
            await pool.execute("UPDATE health_logs SET line_notified = 1 WHERE id = ?", [
              ins.insertId,
            ]);
          }

          const careNote =
            notifyRes.totalCaregivers === 0
              ? `\n(หมายเหตุ: ยังไม่มีญาติผูกบัญชี ให้ส่งรหัสครอบครัว ${user.family_code} ให้ลูกหลานกรอกบนเว็บนะครับ)`
              : `\n(ส่งการ์ดแจ้งเตือนไปยัง LINE ผู้ดูแลแล้ว ${notifyRes.pushedCount} ท่าน)`;

          const statusIcon = bpResult.assessment === "normal" ? "💚" : "💛";
          await replyLineMessages(event.replyToken, [
            {
              type: "text",
              text: `${statusIcon} บันทึกความดันโลหิต ${bpResult.systolic}/${bpResult.diastolic} mmHg เรียบร้อยแล้วครับ!\nผลประเมินเบื้องต้น: ${bpResult.assessmentLabel}${careNote}`,
              quickReply: quickReplyItems(appUrl),
            },
          ]);
          continue;
        }

        if (text === "สบายดี" || text === "ไม่สบาย") {
          if (user.role !== "elderly") {
            await replyLineMessages(event.replyToken, [
              {
                type: "text",
                text: `🔒 สิทธิ์ RBAC: ปุ่มรายงานสุขภาพประจำวันใช้ได้เฉพาะบทบาทผู้สูงอายุ (Elderly) ครับ\nเข้าดูแดชบอร์ดผู้ดูแลได้ที่: ${appUrl}/caregiver`,
              },
            ]);
            continue;
          }
          const status = text === "สบายดี" ? "good" : "unwell";
          const symptomNote =
            status === "unwell" ? "กดแจ้งรู้สึกไม่ค่อยสบายผ่านเมนูใน LINE OA" : null;
          const [ins] = await pool.execute<ResultSetHeader>(
            `INSERT INTO health_logs (elderly_id, status, symptoms, source, line_notified)
             VALUES (?, ?, ?, 'line_chat', 0)`,
            [user.id, status, symptomNote]
          );

          const timestampText = new Date().toLocaleString("th-TH", {
            dateStyle: "medium",
            timeStyle: "short",
          });
          const flex = buildHealthReportFlexMessage({
            elderlyName: String(user.display_name),
            elderlyPhone: user.phone ? String(user.phone) : null,
            status,
            symptoms: symptomNote,
            timestampText,
            appUrl,
          });
          const notifyRes = await notifyCaregiversForElderly(Number(user.id), [flex]);
          if (notifyRes.pushedCount > 0) {
            await pool.execute("UPDATE health_logs SET line_notified = 1 WHERE id = ?", [
              ins.insertId,
            ]);
          }

          const careNote =
            notifyRes.totalCaregivers === 0
              ? `\n(หมายเหตุ: ยังไม่มีญาติผูกบัญชี ให้ส่งรหัสครอบครัว ${user.family_code} ให้ลูกหลานกรอกบนเว็บนะครับ)`
              : `\n(แจ้งเตือนไปยัง LINE ผู้ดูแลแล้ว ${notifyRes.pushedCount} ท่าน)`;

          await replyLineMessages(event.replyToken, [
            {
              type: "text",
              text:
                status === "good"
                  ? `💚 บันทึก 'วันนี้สบายดี' ลงฐานข้อมูลเรียบร้อยแล้วครับ!${careNote}`
                  : `💛 บันทึกอาการ 'รู้สึกไม่ค่อยสบาย' ลงฐานข้อมูลเรียบร้อยแล้วครับ!${careNote}`,
              quickReply: quickReplyItems(appUrl),
            },
          ]);
          continue;
        }

        if (
          text.toUpperCase() === "SOS" ||
          text.includes("ช่วยด้วย") ||
          text.includes("ฉุกเฉิน")
        ) {
          if (user.role !== "elderly") {
            await replyLineMessages(event.replyToken, [
              {
                type: "text",
                text: `🔒 สิทธิ์ RBAC: ปุ่มแจ้งเหตุฉุกเฉิน SOS ใช้ได้เฉพาะบทบาทผู้สูงอายุ (Elderly) ครับ\nเข้าดูแดชบอร์ดผู้ดูแลได้ที่: ${appUrl}/caregiver`,
              },
            ]);
            continue;
          }
          const [ins] = await pool.execute<ResultSetHeader>(
            `INSERT INTO sos_alerts (elderly_id, status, message, source, line_notified)
             VALUES (?, 'pending', 'กดปุ่มขอความช่วยเหลือฉุกเฉิน (SOS) จากในแอป LINE OA', 'line_chat', 0)`,
            [user.id]
          );
          const timestampText = new Date().toLocaleString("th-TH", {
            dateStyle: "medium",
            timeStyle: "short",
          });
          const flex = buildSosAlertFlexMessage({
            sosId: ins.insertId,
            elderlyName: String(user.display_name),
            elderlyPhone: user.phone ? String(user.phone) : null,
            message: "กดปุ่มขอความช่วยเหลือฉุกเฉิน (SOS) จากในแอป LINE OA",
            timestampText,
            appUrl,
          });
          const notifyRes = await notifyCaregiversForElderly(Number(user.id), [flex]);
          if (notifyRes.pushedCount > 0) {
            await pool.execute("UPDATE sos_alerts SET line_notified = 1 WHERE id = ?", [
              ins.insertId,
            ]);
          }

          await replyLineMessages(event.replyToken, [
            {
              type: "text",
              text: `🚨 ส่งสัญญาณขอความช่วยเหลือฉุกเฉิน (SOS) แล้วครับ! กดปุ่ม "📍 ส่งพิกัดฉุกเฉิน GPS" ด้านล่างเพื่อแนบแผนที่เพิ่มเติมได้ทันทีครับ`,
              quickReply: quickReplyItems(appUrl),
            },
          ]);
          continue;
        }

        await replyLineMessages(event.replyToken, [
          {
            type: "text",
            text: `สวัสดีครับคุณ ${user.display_name} 💚\nกดปุ่มเมนูด้านล่างเพื่อรายงานสุขภาพ / ขอความช่วยเหลือ SOS หรือพิมพ์ค่าความดันส่งมาในแชทนี้ได้เลย เช่น "120/80" หรือ "ความดัน 125/82" (รหัสครอบครัวของคุณ: ${user.family_code})`,
            quickReply: quickReplyItems(appUrl),
          },
        ]);
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Webhook processing error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
