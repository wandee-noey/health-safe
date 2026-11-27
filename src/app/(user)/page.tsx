import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  BellRing,
  CheckCircle2,
  HeartPulse,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Smartphone,
  Users,
} from "lucide-react";
import { ROLE_META } from "@/lib/rbac";
import { getCurrentUser } from "@/lib/session";

export default async function HomePage() {
  const user = await getCurrentUser();

  return (
    <div className="space-y-12">
      {/* Hero Section */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12">
        <div className="grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100/80 border border-emerald-300 text-emerald-900 text-xs font-semibold">
              <HeartPulse className="w-4 h-4 text-emerald-700" />
              บริการดูแลผู้สูงอายุประจำวัน & แจ้งเหตุฉุกเฉินผ่าน LINE
            </div>

            <h1 className="font-display font-bold text-3xl sm:text-5xl text-[#11241d] leading-[1.18] tracking-tight">
              ปุ่มเดียวส่งข่าวบอกลูกหลาน{" "}
              <span className="text-emerald-700">อุ่นใจทุกวันในครอบครัว</span>{" "}
              ผ่านแอป LINE ทันที
            </h1>

            <p className="text-base sm:text-lg text-[#4e655d] leading-relaxed max-w-2xl">
              <strong>Health Safe</strong> ออกแบบให้ผู้สูงอายุเช็กอินสุขภาพประจำวันหรือกดขอความช่วยเหลือฉุกเฉิน (SOS) พร้อมพิกัดแผนที่ GPS ได้ง่ายที่สุด ทั้งบนหน้าเว็บปุ่มใหญ่และจากเมนูในแชท LINE โดยแจ้งเตือนตรงถึง LINE ของลูกหลานทันที
            </p>

            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 pt-1">
              {user ? (
                <Link
                  href={ROLE_META[user.role].homePath}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-semibold text-base shadow-md transition-colors"
                >
                  เข้าสู่หน้าใช้งานของคุณ (
                  {user.role === "elderly" ? "ผู้สูงอายุ" : "ลูกหลาน/ผู้ดูแล"})
                  <ArrowRight className="w-5 h-5 shrink-0" />
                </Link>
              ) : (
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-2xl bg-[#06C755] hover:bg-[#05b34c] text-white font-display font-semibold text-base shadow-md transition-colors"
                >
                  <MessageCircle className="w-5 h-5 fill-current shrink-0" />
                  เริ่มต้นใช้งานด้วยบัญชี LINE
                  <ArrowRight className="w-5 h-5 shrink-0" />
                </Link>
              )}

              <a
                href="https://line.me/R/ti/p/@160gslde"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-white hover:bg-slate-50 text-[#11241d] border border-[#d8e4df] font-semibold text-sm transition-colors"
              >
                + เพิ่มเพื่อน LINE OA (@160gslde)
              </a>
            </div>
          </div>

          {/* Signature Tactile Care Station Preview */}
          <div className="lg:col-span-5">
            <div className="bg-white rounded-3xl border-2 border-[#d8e4df] p-4 sm:p-6 shadow-lg space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">
                    หน้าจอผู้สูงอายุ
                  </div>
                  <div className="font-display font-bold text-base sm:text-lg text-[#11241d]">
                    ปุ่มใหญ่ กดง่าย ไม่ซับซ้อน
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-mono font-semibold border border-emerald-200 whitespace-nowrap shrink-0">
                  เชื่อมผ่านรหัส 6 หลัก
                </span>
              </div>

              <div className="space-y-3">
                <div className="rounded-2xl bg-emerald-600 text-white p-3.5 sm:p-4 flex items-center justify-between gap-3 shadow-sm">
                  <div className="flex items-center gap-3 min-w-0">
                    <CheckCircle2 className="w-7 h-7 sm:w-8 sm:h-8 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-display font-bold text-base sm:text-lg">
                        วันนี้สบายดี
                      </div>
                      <div className="text-xs text-emerald-100">
                        กดเช็กอินประจำวัน ส่งไลน์บอกลูกหลานให้อุ่นใจ
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-semibold bg-white/20 px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0">
                    1 คลิก
                  </span>
                </div>

                <div className="rounded-2xl bg-amber-500 text-slate-950 p-3.5 sm:p-4 flex items-center justify-between gap-3 shadow-sm">
                  <div className="flex items-center gap-3 min-w-0">
                    <AlertCircle className="w-7 h-7 sm:w-8 sm:h-8 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-display font-bold text-base sm:text-lg">
                        รู้สึกไม่ค่อยสบาย
                      </div>
                      <div className="text-xs text-amber-950/80">
                        จิ้มเลือกอาการ เช่น เวียนหัว มีไข้ + บันทึกความดัน
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-semibold bg-black/10 px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0">
                    แจ้งอาการ
                  </span>
                </div>

                <div className="rounded-2xl bg-red-600 text-white p-3.5 sm:p-4 flex items-center justify-between gap-3 shadow-md border-2 border-red-300">
                  <div className="flex items-center gap-3 min-w-0">
                    <BellRing className="w-7 h-7 sm:w-8 sm:h-8 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-display font-bold text-base sm:text-lg">
                        ขอความช่วยเหลือฉุกเฉิน (SOS)
                      </div>
                      <div className="text-xs text-red-100 flex items-start sm:items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 sm:mt-0" />
                        <span>ส่งการ์ดด่วน + พิกัดแผนที่ GPS เข้า LINE ลูกหลานทันที</span>
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-bold bg-white text-red-700 px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0">
                    ด่วน
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3-Step Family Setup */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="bg-white rounded-3xl border border-[#d8e4df] p-6 sm:p-8">
          <h2 className="font-display font-bold text-xl sm:text-2xl text-[#11241d] mb-6">
            เริ่มต้นใช้งานง่ายๆ ในครอบครัวเพียง 3 ขั้นตอน
          </h2>
          <div className="grid sm:grid-cols-3 gap-5">
            <div className="rounded-2xl bg-[#f6faf8] p-5 border border-[#d8e4df] space-y-2">
              <div className="w-10 h-10 rounded-xl bg-[#06C755]/15 text-[#059669] flex items-center justify-center">
                <Smartphone className="w-5 h-5" />
              </div>
              <h3 className="font-display font-bold text-base text-[#11241d]">
                1. เพิ่มเพื่อน LINE และเข้าสู่ระบบ
              </h3>
              <p className="text-sm text-[#4e655d]">
                ทั้งผู้สูงอายุและลูกหลานเพิ่มเพื่อน <strong>@160gslde (Healthy Self)</strong> และกดเข้าสู่ระบบด้วย LINE เพื่อเลือกบทบาทของตัวเอง
              </p>
            </div>

            <div className="rounded-2xl bg-[#f6faf8] p-5 border border-[#d8e4df] space-y-2">
              <div className="w-10 h-10 rounded-xl bg-sky-100 text-sky-800 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="font-display font-bold text-base text-[#11241d]">
                2. ผูกครอบครัวด้วยรหัส 6 หลัก
              </h3>
              <p className="text-sm text-[#4e655d]">
                ผู้สูงอายุจะมี <strong>รหัสครอบครัว 6 หลัก</strong> ส่วนตัว ให้ลูกหลานนำรหัสนี้มากรอกผูกบัญชีเพื่อดูแลเฉพาะคนในบ้านของตนเองอย่างปลอดภัย
              </p>
            </div>

            <div className="rounded-2xl bg-[#f6faf8] p-5 border border-[#d8e4df] space-y-2">
              <div className="w-10 h-10 rounded-xl bg-red-100 text-red-700 flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
              <h3 className="font-display font-bold text-base text-[#11241d]">
                3. กดได้ทั้งบนเว็บและในแชท LINE
              </h3>
              <p className="text-sm text-[#4e655d]">
                เมื่อผู้สูงอายุกดปุ่มบนหน้าเว็บหรือกดจากแถบเมนูในแชท LINE ลูกหลานจะได้รับการ์ดแจ้งเตือนทันทีและกดรับเรื่องตอบกลับได้ในคลิกเดียว
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
