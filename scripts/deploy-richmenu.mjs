import fs from "node:fs";
import path from "node:path";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const raw of fs.readFileSync(envPath, "utf8").split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const idx = line.indexOf("=");
    if (idx === -1) continue;
    const k = line.slice(0, idx).trim();
    const v = line.slice(idx + 1).trim();
    if (!(k in process.env)) process.env[k] = v;
  }
}

async function main() {
  loadEnvLocal();
  const token = process.env.LINE_MESSAGING_CHANNEL_ACCESS_TOKEN;
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3001").replace(/\/$/, "");
  const liffId = (process.env.NEXT_PUBLIC_LIFF_ID || "").trim();
  const fullWebUri = liffId ? `https://liff.line.me/${liffId}` : `${appUrl}/login`;

  if (!token) {
    throw new Error("Missing LINE_MESSAGING_CHANNEL_ACCESS_TOKEN in .env.local");
  }

  const richMenuBody = {
    size: { width: 1200, height: 810 },
    selected: true,
    name: "Health Safe Main Menu",
    chatBarText: "ปุ่มกดสุขภาพ",
    areas: [
      {
        bounds: { x: 0, y: 0, width: 1200, height: 449 },
        action: { type: "message", label: "วันนี้สบายดี", text: "สบายดี" },
      },
      {
        bounds: { x: 0, y: 449, width: 400, height: 361 },
        action: { type: "message", label: "ไม่ค่อยสบาย", text: "ไม่สบาย" },
      },
      {
        bounds: { x: 400, y: 449, width: 400, height: 361 },
        action: { type: "message", label: "ฉุกเฉิน SOS", text: "SOS" },
      },
      {
        bounds: { x: 800, y: 449, width: 400, height: 361 },
        action: {
          type: "uri",
          label: "เปิดหน้าเว็บเต็ม",
          uri: fullWebUri,
        },
      },
    ],
  };

  console.log("1. Creating Rich Menu on LINE OA...");
  const createRes = await fetch("https://api.line.me/v2/bot/richmenu", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(richMenuBody),
  });
  if (!createRes.ok) {
    throw new Error(`Create Rich Menu failed: ${await createRes.text()}`);
  }
  const { richMenuId } = await createRes.json();
  console.log("   Created richMenuId:", richMenuId);

  console.log("2. Uploading Rich Menu PNG image...");
  const pngBuffer = fs.readFileSync(
    path.join(process.cwd(), "public", "richmenu-health-safe.png")
  );
  const uploadRes = await fetch(
    `https://api-data.line.me/v2/bot/richmenu/${richMenuId}/content`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "image/png",
      },
      body: pngBuffer,
    }
  );
  if (!uploadRes.ok) {
    throw new Error(`Upload Rich Menu PNG failed: ${await uploadRes.text()}`);
  }
  console.log("   Uploaded PNG successfully!");

  console.log("3. Setting as Default Rich Menu for all LINE OA users...");
  const defaultRes = await fetch(
    `https://api.line.me/v2/bot/user/all/richmenu/${richMenuId}`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (!defaultRes.ok) {
    throw new Error(`Set default Rich Menu failed: ${await defaultRes.text()}`);
  }
  console.log("Rich Menu is now LIVE on LINE OA!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
