"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  HeartHandshake,
  LogOut,
  Settings,
  UserCheck,
} from "lucide-react";
import { ROLE_META } from "@/lib/rbac";
import type { UserRecord } from "@/lib/types";

interface NavbarProps {
  user: UserRecord | null;
}

export function Navbar({ user }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const currentRole = user?.role || "guest";
  const roleMeta = ROLE_META[currentRole];

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  const navItems = [
    { href: "/", label: "หน้าแรก" },
    ...(user?.role === "elderly"
      ? [{ href: "/elderly", label: "ปุ่มกดรายงานสุขภาพ" }]
      : []),
    ...(user?.role === "caregiver"
      ? [{ href: "/caregiver", label: "ครอบครัวของฉัน" }]
      : []),
    ...(user ? [{ href: "/profile", label: "ตั้งค่าโปรไฟล์" }] : []),
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[#d8e4df]">
      <div className="max-w-6xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-4 xl:gap-6 min-w-0">
          <Link href="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm group-hover:bg-emerald-700 transition-colors shrink-0">
              <HeartHandshake className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-display font-bold text-base sm:text-lg leading-tight text-[#11241d] tracking-tight whitespace-nowrap">
                Health Safe
              </div>
              <div className="hidden sm:block text-[11px] text-[#4e655d] leading-none whitespace-nowrap">
                ดูแลผู้สูงอายุเชื่อมลูกหลานผ่าน LINE
              </div>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-1 shrink-0">
            {navItems.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                    active
                      ? "bg-emerald-50 text-emerald-800 font-semibold"
                      : "text-[#4e655d] hover:text-[#11241d] hover:bg-slate-100"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {user && (
            <span
              className={`hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 ${roleMeta.badgeClass}`}
            >
              {user.role === "elderly" ? "ผู้สูงอายุ" : "ลูกหลาน / ผู้ดูแล"}
            </span>
          )}

          {user ? (
            <div className="flex items-center gap-1.5 shrink-0">
              <Link
                href="/profile"
                className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 min-h-[38px] rounded-xl bg-slate-100 hover:bg-slate-200 text-xs sm:text-sm font-medium text-[#11241d] transition-colors whitespace-nowrap"
                title="ตั้งค่าโปรไฟล์และบทบาท"
              >
                {user.picture_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.picture_url}
                    alt={user.display_name}
                    className="w-6 h-6 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <UserCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                )}
                <span className="max-w-[92px] sm:max-w-[140px] truncate">
                  {user.display_name}
                </span>
                <Settings className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                title="ออกจากระบบ"
                aria-label="ออกจากระบบ"
                className="p-2.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2 min-h-[40px] rounded-xl bg-[#06C755] hover:bg-[#05b34c] text-white text-xs sm:text-sm font-semibold shadow-sm whitespace-nowrap transition-colors"
            >
              <span className="sm:hidden">เข้าสู่ระบบ LINE</span>
              <span className="hidden sm:inline">เข้าสู่ระบบด้วย LINE</span>
            </Link>
          )}
        </div>
      </div>

      {/* Mobile & Tablet Secondary Nav (< 1024px) */}
      {navItems.length > 1 && (
        <div className="lg:hidden border-t border-[#e8f0ec] px-3 sm:px-6 py-2 flex items-center gap-1.5 overflow-x-auto bg-[#fafcfb]">
          {navItems.map((item) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`whitespace-nowrap shrink-0 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                  active
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-[#4e655d] hover:bg-slate-100"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      )}
    </header>
  );
}
