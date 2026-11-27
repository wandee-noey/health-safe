import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ENV_PATH = path.join(process.cwd(), ".env.local");
const LOCAL_URL = process.env.LOCAL_URL || "http://localhost:3001";

function readEnvMap() {
  if (!fs.existsSync(ENV_PATH)) return {};
  const map = {};
  for (const raw of fs.readFileSync(ENV_PATH, "utf8").split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const idx = line.indexOf("=");
    if (idx === -1) continue;
    map[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  }
  return map;
}

function updateEnvAppUrl(newUrl) {
  if (!fs.existsSync(ENV_PATH)) return;
  const raw = fs.readFileSync(ENV_PATH, "utf8");
  const updated = /^NEXT_PUBLIC_APP_URL=/m.test(raw)
    ? raw.replace(/^NEXT_PUBLIC_APP_URL=.*$/m, `NEXT_PUBLIC_APP_URL=${newUrl}`)
    : `${raw.trimEnd()}\nNEXT_PUBLIC_APP_URL=${newUrl}\n`;
  fs.writeFileSync(ENV_PATH, updated, "utf8");
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function syncLineEndpoints(tunnelUrl) {
  const env = readEnvMap();
  updateEnvAppUrl(tunnelUrl);
  console.log(`\n[1/3] อัปเดต NEXT_PUBLIC_APP_URL ใน .env.local -> ${tunnelUrl}`);

  const oaToken = env.LINE_MESSAGING_CHANNEL_ACCESS_TOKEN;
  if (oaToken) {
    const webhookEndpoint = `${tunnelUrl}/api/line/webhook`;
    let putOk = false;
    let lastPutErr = "";
    for (let attempt = 0; attempt < 5; attempt++) {
      await sleep(attempt === 0 ? 3500 : 2500);
      const putWh = await fetch("https://api.line.me/v2/bot/channel/webhook/endpoint", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${oaToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ endpoint: webhookEndpoint }),
      });
      if (putWh.ok) {
        putOk = true;
        break;
      }
      lastPutErr = `(${putWh.status}): ${await putWh.text()}`;
    }

    if (!putOk) {
      console.error(`[2/3] ตั้งค่า LINE Webhook ไม่สำเร็จ ${lastPutErr}`);
    } else {
      let verified = false;
      for (let i = 0; i < 4; i++) {
        await sleep(2500);
        const testRes = await fetch("https://api.line.me/v2/bot/channel/webhook/test", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${oaToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ endpoint: webhookEndpoint }),
        });
        const testJson = await testRes.json().catch(() => ({}));
        if (testJson.success) {
          verified = true;
          break;
        }
      }
      console.log(
        `[2/3] อัปเดต LINE OA Webhook อัตโนมัติแล้ว -> ${webhookEndpoint} (${
          verified ? "Verify 200 OK" : "รอ DNS ซิงก์สักครู่"
        })`
      );
    }
  }

  const liffId = env.NEXT_PUBLIC_LIFF_ID;
  const loginId = env.LINE_LOGIN_CHANNEL_ID;
  const loginSecret = env.LINE_LOGIN_CHANNEL_SECRET;
  if (liffId && loginId && loginSecret) {
    const tokRes = await fetch("https://api.line.me/v2/oauth/accessToken", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "client_credentials",
        client_id: loginId,
        client_secret: loginSecret,
      }),
    });
    const tokData = await tokRes.json().catch(() => ({}));
    if (tokData.access_token) {
      const liffUrl = `${tunnelUrl}/liff`;
      const putLiff = await fetch(`https://api.line.me/liff/v1/apps/${liffId}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${tokData.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          view: { type: "full", url: liffUrl, moduleMode: true },
        }),
      });
      if (putLiff.ok) {
        console.log(`[3/3] อัปเดต LIFF Endpoint อัตโนมัติแล้ว -> ${liffUrl}`);
      } else {
        console.error(`[3/3] อัปเดต LIFF ไม่สำเร็จ (${putLiff.status}):`, await putLiff.text());
      }
    }
  }

  console.log("\n==============================================================");
  console.log("  Health Safe พร้อมใช้งานทั้งบนคอมและ LINE OA (ไม่ต้องแก้เว็บ LINE)");
  console.log(`  • บนคอม (เร็วสุด):   ${LOCAL_URL}`);
  if (liffId) {
    console.log(`  • บนมือถือ / LINE:  https://liff.line.me/${liffId} (ลิงก์ถาวร)`);
  }
  console.log(`  • Cloudflare URL:  ${tunnelUrl}`);
  console.log("==============================================================\n");
}

console.log(`กำลังเปิด Cloudflare Tunnel เชื่อมกับ ${LOCAL_URL} ...`);
const child = spawn("npx", ["cloudflared", "tunnel", "--url", LOCAL_URL], {
  stdio: ["inherit", "pipe", "pipe"],
  shell: process.platform === "win32",
});

let synced = false;
function handleChunk(chunk) {
  const text = chunk.toString();
  process.stderr.write(text);
  if (!synced) {
    const match = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
    if (match) {
      synced = true;
      syncLineEndpoints(match[0]).catch((err) => {
        console.error("Auto-sync failed:", err);
      });
    }
  }
}

child.stdout.on("data", handleChunk);
child.stderr.on("data", handleChunk);

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    child.kill(sig);
    process.exit(0);
  });
}
