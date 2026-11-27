import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { ROLE_META } from "@/lib/rbac";
import { getCurrentUser } from "@/lib/session";
import type { AppRole } from "@/lib/types";

export default async function ForbiddenPage({
  searchParams,
}: {
  searchParams: Promise<{ required?: string; attempted?: string }>;
}) {
  const params = await searchParams;
  const user = await getCurrentUser();
  const currentRole: AppRole = user?.role || "guest";
  const requiredRole = (params.required as AppRole) || "elderly";

  return (
    <div className="max-w-lg mx-auto px-4 py-14">
      <div className="bg-white rounded-3xl border-2 border-red-200 p-7 text-center space-y-4 shadow-sm">
        <div className="w-14 h-14 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <div className="inline-block px-3 py-1 rounded-full bg-red-50 text-red-700 text-xs font-mono font-semibold border border-red-200">
          HTTP 403 • ไม่มีสิทธิ์เข้าถึงหน้านี้
        </div>
        <h1 className="font-display font-bold text-2xl text-[#11241d]">
          หน้านี้สำหรับ{ROLE_META[requiredRole]?.labelTh || requiredRole}เท่านั้น
        </h1>
        <p className="text-sm text-[#4e655d] leading-relaxed">
          บัญชีของคุณอยู่ในบทบาท{" "}
          <strong>{ROLE_META[currentRole].labelTh}</strong> จึงไม่สามารถเข้าใช้งานหน้า{" "}
          <code>{params.attempted || "ดังกล่าว"}</code> ได้
        </p>
        <div className="pt-2 flex flex-wrap justify-center gap-3">
          <Link
            href={ROLE_META[currentRole].homePath}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors"
          >
            กลับหน้าหลักของคุณ
          </Link>
          {user && (
            <Link
              href="/profile"
              className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#11241d] text-sm font-semibold transition-colors"
            >
              ตั้งค่าโปรไฟล์ / เปลี่ยนบทบาท
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
