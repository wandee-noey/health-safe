"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BellRing,
  Database,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Users,
} from "lucide-react";

interface AdminSidebarShellProps {
  admin: {
    id: number;
    displayName: string;
    username: string;
  };
  activeSosCount: number;
  dbConnected: boolean;
  lineReady: boolean;
  children: React.ReactNode;
}

export function AdminSidebarShell({
  admin,
  activeSosCount,
  dbConnected,
  lineReady,
  children,
}: AdminSidebarShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      router.refresh();
    }, 8000);
    return () => clearInterval(timer);
  }, [autoRefresh, router]);

  function handleManualRefresh() {
    setRefreshing(true);
    router.refresh();
    setTimeout(() => setRefreshing(false), 500);
  }

  async function handleLogout() {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  const menuItems = [
    {
      href: "/admin",
      label: "ภาพรวมระบบ",
      sub: "Overview Dashboard",
      icon: LayoutDashboard,
      exact: true,
    },
    {
      href: "/admin/sos",
      label: "ศูนย์เฝ้าระวังฉุกเฉิน",
      sub: "SOS Incident Center",
      icon: BellRing,
      badge: activeSosCount > 0 ? activeSosCount : undefined,
    },
    {
      href: "/admin/users",
      label: "จัดการผู้ใช้ & ผูกครอบครัว",
      sub: "Users & Family Links",
      icon: Users,
    },
    {
      href: "/admin/rbac",
      label: "สิทธิ์ระบบ & บัญชีแอดมิน",
      sub: "RBAC Matrix & Staff",
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col lg:flex-row">
      {/* Dark Enterprise Sidebar */}
      <aside className="w-full lg:w-72 bg-[#0f172a] text-slate-200 flex flex-col shrink-0 lg:min-h-screen border-b lg:border-b-0 lg:border-r border-slate-800">
        <div className="p-5 border-b border-slate-800 flex items-center justify-between lg:block">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-display font-bold shadow">
              HS
            </div>
            <div>
              <div className="font-display font-bold text-base text-white leading-tight">
                Health Safe Admin
              </div>
              <div className="text-[11px] font-mono text-indigo-400">
                BACKOFFICE PORTAL
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="lg:hidden px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-red-600/80 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            ออกระบบ
          </button>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1.5 overflow-x-auto">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl transition-colors whitespace-nowrap ${
                  active
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className="w-5 h-5 shrink-0" />
                  <div>
                    <div className="text-sm font-semibold leading-tight">
                      {item.label}
                    </div>
                    <div
                      className={`hidden lg:block text-[11px] ${
                        active ? "text-indigo-200" : "text-slate-400"
                      }`}
                    >
                      {item.sub}
                    </div>
                  </div>
                </div>
                {item.badge !== undefined && (
                  <span className="px-2 py-0.5 rounded-full bg-red-500 text-white text-xs font-bold">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="hidden lg:flex flex-col gap-3 mt-auto p-4 border-t border-slate-800 text-xs">
          {/* System Health */}
          <div className="rounded-xl bg-slate-900 border border-slate-800 p-3 space-y-2">
            <div className="flex items-center justify-between text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5" />
                MySQL / TiDB
              </span>
              <span
                className={`font-semibold ${
                  dbConnected ? "text-emerald-400" : "text-amber-400"
                }`}
              >
                {dbConnected ? "Connected" : "Offline"}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5" />
                LINE OA API
              </span>
              <span
                className={`font-semibold ${
                  lineReady ? "text-emerald-400" : "text-amber-400"
                }`}
              >
                {lineReady ? "Active" : "Pending"}
              </span>
            </div>
          </div>

          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-800/70 hover:bg-slate-800 text-slate-300 hover:text-white transition-colors"
          >
            <span>เปิดดูหน้าเว็บผู้ใช้หลัก</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          {/* Admin Account Card */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
            <div className="min-w-0">
              <div className="font-semibold text-white truncate">
                {admin.displayName}
              </div>
              <div className="text-[11px] font-mono text-slate-400 truncate">
                @{admin.username} • Role: admin
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="ออกจากระบบหลังบ้าน"
              className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-800 cursor-pointer transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Control Bar */}
        <header className="min-h-14 py-2 bg-white border-b border-slate-200 px-4 sm:px-8 flex flex-wrap items-center justify-between gap-2.5 sticky top-0 z-30">
          <div className="text-xs sm:text-sm font-medium text-slate-600 whitespace-nowrap">
            ระบบบริหารจัดการหลังบ้าน{" "}
            <span className="hidden sm:inline text-slate-400">
              • Health Safe Backoffice
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setAutoRefresh((v) => !v)}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                autoRefresh
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-slate-50 border-slate-200 text-slate-600"
              }`}
            >
              {autoRefresh ? "● Auto 8s" : "○ Auto ปิด"}
            </button>
            <button
              type="button"
              onClick={handleManualRefresh}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap transition-colors"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              รีเฟรช
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
