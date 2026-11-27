"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  HeartHandshake,
  MessageCircle,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";

function LoginContent() {
  const searchParams = useSearchParams();
  const errorParam = searchParams.get("error");

  return (
    <div className="max-w-lg mx-auto px-4 py-12 space-y-6">
      <div className="bg-white rounded-3xl border border-[#d8e4df] p-6 sm:p-8 shadow-sm space-y-6">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-sm">
            <HeartHandshake className="w-7 h-7" />
          </div>
          <h1 className="font-display font-bold text-2xl text-[#11241d]">
            เข้าสู่ระบบ Health Safe
          </h1>
          <p className="text-sm text-[#4e655d]">
            เข้าสู่ระบบด้วยบัญชี LINE สำหรับผู้สูงอายุและลูกหลานผู้ดูแล เพื่อรับ-ส่งแจ้งเตือนสุขภาพและเหตุฉุกเฉินผ่าน LINE ทันที
          </p>
        </div>

        {errorParam && (
          <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs text-red-800 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">ไม่สามารถเข้าสู่ระบบได้</div>
              <div className="mt-0.5 break-all">
                {errorParam === "account_disabled"
                  ? "บัญชีนี้ถูกระงับการใช้งานชั่วคราว กรุณาติดต่อผู้ดูแลระบบ"
                  : errorParam}
              </div>
            </div>
          </div>
        )}

        <div className="space-y-3">
          <a
            href="/api/auth/line/login"
            className="w-full py-4 px-5 rounded-2xl bg-[#06C755] hover:bg-[#05b34c] text-white font-display font-bold text-base flex items-center justify-center gap-2.5 shadow-md transition-colors"
          >
            <MessageCircle className="w-5 h-5 fill-current" />
            เข้าสู่ระบบด้วยบัญชี LINE
          </a>

          <a
            href="https://line.me/R/ti/p/@160gslde"
            target="_blank"
            rel="noreferrer"
            className="w-full py-3 px-4 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
          >
            + เพิ่มเพื่อน LINE Official Account: Healthy Self (@160gslde)
          </a>

          <div className="pt-3 border-t border-slate-100 space-y-2">
            <div className="text-[11px] font-semibold text-slate-400 text-center">
              บัญชีทดสอบสำหรับตรวจงาน (ไม่ต้องล็อกอิน LINE)
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <a
                href="/api/auth/test-elderly"
                className="py-3 px-3 rounded-xl bg-slate-100 hover:bg-emerald-50 hover:border-emerald-200 border border-transparent text-[#11241d] text-xs font-semibold flex flex-col items-center justify-center gap-1 text-center transition-colors"
              >
                <UserCheck className="w-4 h-4 text-emerald-600" />
                <span>ทดสอบผู้สูงอายุ</span>
                <span className="text-[10px] font-normal text-slate-500">
                  คุณยายสมศรี • 884920
                </span>
              </a>

              <a
                href="/api/auth/test-caregiver"
                className="py-3 px-3 rounded-xl bg-slate-100 hover:bg-sky-50 hover:border-sky-200 border border-transparent text-[#11241d] text-xs font-semibold flex flex-col items-center justify-center gap-1 text-center transition-colors"
              >
                <Users className="w-4 h-4 text-sky-600" />
                <span>ทดสอบลูกหลาน</span>
                <span className="text-[10px] font-normal text-slate-500">
                  พิมพ์ชนก • ผู้ดูแล
                </span>
              </a>
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-[#f6faf8] border border-[#d8e4df] p-3.5 text-xs text-[#4e655d] flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          <span>
            ปลอดภัยสำหรับทุกคนในครอบครัว — ข้อมูลสุขภาพและตำแหน่งฉุกเฉินจะแสดงเฉพาะลูกหลานที่ผูกด้วยรหัสครอบครัว 6 หลักของคุณเท่านั้น
          </span>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-lg mx-auto p-12 text-center text-sm text-slate-500">
          กำลังโหลด...
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
