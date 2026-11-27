"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, Lock, ShieldCheck, UserCog } from "lucide-react";

export function AdminLoginFormClient({
  activeLineUser,
}: {
  activeLineUser: { displayName: string; role: string } | null;
}) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        redirectTo?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || "เข้าสู่ระบบผู้ดูแลไม่สำเร็จ");
      } else {
        router.push(data.redirectTo || "/admin");
        router.refresh();
      }
    } catch {
      setError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md space-y-5">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-7 sm:p-8 shadow-2xl space-y-6">
        <div className="space-y-2 text-center">
          <div className="w-14 h-14 rounded-2xl bg-indigo-600/20 border border-indigo-500/40 text-indigo-400 flex items-center justify-center mx-auto">
            <UserCog className="w-7 h-7" />
          </div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-[11px] font-mono text-slate-300">
            STAFF BACKOFFICE PORTAL
          </div>
          <h1 className="font-display font-bold text-2xl text-white">
            Health Safe Backoffice
          </h1>
          <p className="text-xs text-slate-400">
            ระบบผู้ดูแลและศูนย์เฝ้าระวังหลังบ้าน (แยกส่วนจากหน้าเว็บผู้ใช้ทั่วไป)
          </p>
        </div>

        {activeLineUser && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3.5 text-xs text-amber-200 space-y-1">
            <div className="font-semibold text-amber-300">
              สิทธิ์ RBAC ปฏิเสธสำหรับบัญชีผู้ใช้ทั่วไป
            </div>
            <div>
              บัญชี LINE ปัจจุบัน (<strong>{activeLineUser.displayName}</strong>) เป็นผู้ใช้ฝั่งครอบครัว ไม่มีสิทธิ์เข้าถึงหลังบ้าน กรุณาเข้าสู่ระบบด้วยรหัสเจ้าหน้าที่ผู้ดูแลระบบ
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-3.5 text-xs text-red-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-300">
              Admin Username
            </label>
            <input
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="กรอกชื่อบัญชีเจ้าหน้าที่"
              className="w-full rounded-xl bg-slate-950 border border-slate-700 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-300">
              Password
            </label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl bg-slate-950 border border-slate-700 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-display font-semibold text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer transition-colors"
          >
            <Lock className="w-4 h-4" />
            {loading ? "กำลังตรวจสอบสิทธิ์..." : "เข้าสู่ระบบหลังบ้าน (Admin Login)"}
          </button>
        </form>

        <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" />
            แยก Session อิสระจากเว็บผู้ใช้หลัก
          </span>
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-slate-300 hover:text-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            ไปหน้าเว็บหลัก
          </Link>
        </div>
      </div>
    </div>
  );
}
