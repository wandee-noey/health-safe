"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Plus, ShieldCheck, UserCog, X } from "lucide-react";
import type { RbacPermissionRow } from "@/lib/rbac";
import type { UserRecord } from "@/lib/types";

export function AdminStaffRbacClient({
  currentAdminId,
  admins,
  matrix,
}: {
  currentAdminId: number;
  admins: UserRecord[];
  matrix: RbacPermissionRow[];
}) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleCreateAdmin(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setError(null);
    try {
      const res = await fetch("/api/admin/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password, displayName, phone }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || "สร้างบัญชี Admin ไม่สำเร็จ");
      } else {
        setMsg(`สร้างบัญชีผู้ดูแลระบบ @${username} เรียบร้อยแล้ว`);
        setUsername("");
        setPassword("");
        setDisplayName("");
        setPhone("");
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function toggleAdminActive(adminId: number, currentActive: number) {
    setError(null);
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: adminId, isActive: currentActive !== 1 }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) {
      setError(data.error || "อัปเดตสถานะไม่สำเร็จ");
    } else {
      router.refresh();
    }
  }

  function renderCell(allowed: boolean) {
    return allowed ? (
      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-emerald-100 text-emerald-700">
        <Check className="w-4 h-4" />
      </span>
    ) : (
      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-100 text-slate-400">
        <X className="w-3.5 h-3.5" />
      </span>
    );
  }

  return (
    <div className="space-y-6">
      {/* Staff Admin Accounts */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
            <UserCog className="w-4 h-4 text-indigo-600" />
            บัญชีเจ้าหน้าที่ผู้ดูแลระบบหลังบ้าน ({admins.length} บัญชี)
          </h2>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}
          {msg && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800">
              {msg}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-3 font-semibold">Username</th>
                  <th className="py-2.5 px-3 font-semibold">ชื่อเจ้าหน้าที่</th>
                  <th className="py-2.5 px-3 font-semibold">เบอร์ติดต่อ</th>
                  <th className="py-2.5 pl-3 font-semibold">สถานะ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {admins.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="py-3 pr-3 font-mono font-semibold text-indigo-700">
                      @{a.username || "admin"}
                      {a.id === currentAdminId && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-indigo-50 text-[10px] text-indigo-600">
                          คุณ
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-900">
                      {a.display_name}
                    </td>
                    <td className="py-3 px-3 text-slate-600">{a.phone || "-"}</td>
                    <td className="py-3 pl-3">
                      <button
                        type="button"
                        disabled={a.id === currentAdminId}
                        onClick={() => toggleAdminActive(a.id, a.is_active)}
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                          a.id === currentAdminId
                            ? "bg-slate-100 text-slate-500 cursor-not-allowed"
                            : a.is_active
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-pointer"
                            : "bg-red-100 text-red-700 cursor-pointer"
                        }`}
                      >
                        {a.is_active ? "Active" : "Suspended"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <form
          onSubmit={handleCreateAdmin}
          className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-3.5 text-xs"
        >
          <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
            <Plus className="w-4 h-4 text-indigo-600" />
            เพิ่มบัญชีเจ้าหน้าที่หลังบ้าน (Admin)
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-semibold text-slate-700">Username</label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="เช่น staff02"
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-slate-700">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="อย่างน้อย 4 ตัวอักษร"
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="font-semibold text-slate-700">ชื่อ-นามสกุลเจ้าหน้าที่</label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="เช่น เจ้าหน้าที่ศูนย์ดูแลผู้สูงอายุ"
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div className="space-y-1">
            <label className="font-semibold text-slate-700">เบอร์โทร (ถ้ามี)</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="02-xxx-xxxx"
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer transition-colors"
          >
            {saving ? "กำลังสร้างบัญชี..." : "สร้างบัญชีผู้ดูแลระบบ"}
          </button>
        </form>
      </div>

      {/* RBAC Matrix */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-indigo-600" />
          <h2 className="font-display font-bold text-base text-slate-900">
            ตารางกำหนดสิทธิ์ตามบทบาท (Role-Based Access Control Matrix)
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b-2 border-slate-200 bg-slate-50 text-slate-700">
                <th className="py-3 px-3 font-semibold">หมวดหมู่</th>
                <th className="py-3 px-3 font-semibold">ความสามารถ / สิทธิ์การเข้าถึง</th>
                <th className="py-3 px-3 text-center font-semibold">Guest</th>
                <th className="py-3 px-3 text-center font-semibold text-emerald-800">
                  Elderly
                </th>
                <th className="py-3 px-3 text-center font-semibold text-sky-800">
                  Caregiver
                </th>
                <th className="py-3 px-3 text-center font-semibold text-indigo-800">
                  Admin
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {matrix.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50">
                  <td className="py-3 px-3 font-medium text-slate-500 whitespace-nowrap">
                    {row.category}
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-semibold text-slate-900">{row.feature}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {row.description}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-center">{renderCell(row.guest)}</td>
                  <td className="py-3 px-3 text-center">{renderCell(row.elderly)}</td>
                  <td className="py-3 px-3 text-center">{renderCell(row.caregiver)}</td>
                  <td className="py-3 px-3 text-center">{renderCell(row.admin)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
