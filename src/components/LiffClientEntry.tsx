"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, MessageCircle, Smartphone } from "lucide-react";

interface LiffClientEntryProps {
  initialFocus?: string | null;
}

export function LiffClientEntry({ initialFocus }: LiffClientEntryProps) {
  const router = useRouter();
  const [statusText, setStatusText] = useState("กำลังเข้าสู่ระบบ Health Safe...");
  const [fallbackMode, setFallbackMode] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function bootLiff() {
      try {
        const liffId = process.env.NEXT_PUBLIC_LIFF_ID;
        if (!liffId) {
          if (!cancelled) {
            setStatusText(
              "ยังไม่ได้ระบุ NEXT_PUBLIC_LIFF_ID ใน .env.local — กดปุ่มด้านล่างเพื่อเข้าสู่ระบบผ่าน LINE Login แทนได้ทันทีครับ"
            );
            setFallbackMode(true);
          }
          return;
        }

        const liff = (await import("@line/liff")).default;
        await liff.init({ liffId });

        if (!liff.isLoggedIn()) {
          liff.login({ redirectUri: window.location.href });
          return;
        }

        const accessToken = liff.getAccessToken();
        if (!accessToken) {
          setFallbackMode(true);
          return;
        }

        const authRes = await fetch("/api/auth/line/liff", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ accessToken }),
        });
        const authData = (await authRes.json()) as {
          ok?: boolean;
          role?: string;
          isOnboarded?: boolean;
        };

        if (authData.ok && !cancelled) {
          const urlParams = new URLSearchParams(window.location.search);
          const focusParam =
            urlParams.get("focus") ||
            (urlParams.get("liff.state")?.includes("focus=bp") ? "bp" : null) ||
            initialFocus;

          if (!authData.isOnboarded) {
            router.replace("/onboarding");
          } else if (authData.role === "caregiver") {
            router.replace("/caregiver");
          } else {
            router.replace(focusParam === "bp" ? "/elderly?focus=bp" : "/elderly");
          }
        } else if (!cancelled) {
          setFallbackMode(true);
        }
      } catch {
        if (!cancelled) {
          setStatusText("ไม่สามารถเริ่มต้น LIFF ได้ กรุณาเข้าใช้งานผ่านปุ่มด้านล่าง");
          setFallbackMode(true);
        }
      }
    }

    bootLiff();
    return () => {
      cancelled = true;
    };
  }, [router, initialFocus]);

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="bg-white rounded-3xl border border-[#d8e4df] p-7 text-center space-y-5 shadow-sm">
        <div className="w-14 h-14 rounded-2xl bg-[#06C755] text-white flex items-center justify-center mx-auto">
          {fallbackMode ? (
            <Smartphone className="w-7 h-7" />
          ) : (
            <Loader2 className="w-7 h-7 animate-spin" />
          )}
        </div>
        <h1 className="font-display font-bold text-xl text-[#11241d]">
          Health Safe
        </h1>
        <p className="text-sm text-[#4e655d]">{statusText}</p>

        {fallbackMode && (
          <div className="pt-2">
            <a
              href="/api/auth/line/login"
              className="w-full py-3.5 px-4 rounded-2xl bg-[#06C755] hover:bg-[#05b34c] text-white font-display font-bold text-sm flex items-center justify-center gap-2"
            >
              <MessageCircle className="w-4 h-4 fill-current" />
              เข้าสู่ระบบด้วย LINE Login
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
