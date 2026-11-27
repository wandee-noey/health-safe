"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Link2, Search, Trash2, Users } from "lucide-react";
import type { CaregiverLinkRecord, UserRecord, UserRole } from "@/lib/types";

export function AdminUsersManagerClient({
  users,
  links,
}: {
  users: UserRecord[];
  links: CaregiverLinkRecord[];
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "elderly" | "caregiver">("all");
  const [elderlyId, setElderlyId] = useState("");
  const [caregiverId, setCaregiverId] = useState("");
  const [relationship, setRelationship] = useState("ลูกหลาน/ผู้ดูแล");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const elderlyUsers = users.filter((u) => u.role === "elderly" && u.is_active === 1);
  const caregiverUsers = users.filter((u) => u.role === "caregiver" && u.is_active === 1);

  const filteredUsers = users.filter((u) => {
    if (roleFilter !== "all" && u.role !== roleFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      u.display_name.toLowerCase().includes(q) ||
      (u.phone || "").toLowerCase().includes(q) ||
      (u.family_code || "").toLowerCase().includes(q)
    );
  });

  async function updateRole(userId: number, role: UserRole) {
    setBusyId(userId);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, role }),
      });
      if (res.ok) {
        setMsg("อัปเดตบทบาทผู้ใช้งานเรียบร้อยแล้ว");
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function toggleActive(userId: number, currentActive: number) {
    setBusyId(userId);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, isActive: currentActive !== 1 }),
      });
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateLink(e: React.FormEvent) {
    e.preventDefault();
    if (!elderlyId || !caregiverId) return;
    setMsg(null);
    const res = await fetch("/api/admin/links", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        elderlyId: Number(elderlyId),
        caregiverId: Number(caregiverId),
        relationship,
      }),
    });
    if (res.ok) {
      setMsg("ผูกคู่ผู้สูงอายุกับผู้ดูแลรับแจ้งเตือน LINE สำเร็จแล้ว");
      setElderlyId("");
      setCaregiverId("");
      router.refresh();
    }
  }

  async function handleDeleteLink(linkId: number) {
    await fetch(`/api/caregiver/link?id=${linkId}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {msg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-medium text-emerald-900">
          {msg}
        </div>
      )}

      {/* LINE Users Table */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
            <Users className="w-4 h-4 text-indigo-600" />
            รายชื่อผู้ใช้ LINE ทั้งหมด ({users.length} บัญชี)
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาชื่อ / เบอร์ / รหัส..."
                className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {(["all", "elderly", "caregiver"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRoleFilter(r)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                  roleFilter === r
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {r === "all"
                  ? "ทั้งหมด"
                  : r === "elderly"
                  ? "ผู้สูงอายุ"
                  : "ลูกหลาน/ผู้ดูแล"}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 pr-3 font-semibold">ID</th>
                <th className="py-2.5 px-3 font-semibold">ชื่อผู้ใช้ LINE</th>
                <th className="py-2.5 px-3 font-semibold">เบอร์ติดต่อ</th>
                <th className="py-2.5 px-3 font-semibold">รหัสครอบครัว</th>
                <th className="py-2.5 px-3 font-semibold">บทบาท (Role)</th>
                <th className="py-2.5 pl-3 font-semibold">สถานะบัญชี</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUsers.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="py-3 pr-3 font-mono text-slate-400">#{u.id}</td>
                  <td className="py-3 px-3">
                    <div className="font-semibold text-slate-900">
                      {u.display_name}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 truncate max-w-[180px]">
                      {u.line_user_id}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-slate-600">{u.phone || "-"}</td>
                  <td className="py-3 px-3 font-mono font-semibold text-emerald-700">
                    {u.role === "elderly" ? u.family_code || "-" : "-"}
                  </td>
                  <td className="py-3 px-3">
                    <select
                      disabled={busyId === u.id}
                      value={u.role}
                      onChange={(e) => updateRole(u.id, e.target.value as UserRole)}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="elderly">ผู้สูงอายุ (elderly)</option>
                      <option value="caregiver">ลูกหลาน/ผู้ดูแล (caregiver)</option>
                    </select>
                  </td>
                  <td className="py-3 pl-3">
                    <button
                      type="button"
                      disabled={busyId === u.id}
                      onClick={() => toggleActive(u.id, u.is_active)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                        u.is_active
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-red-50 hover:text-red-700 hover:border-red-200"
                          : "bg-red-100 text-red-700 border border-red-200"
                      }`}
                    >
                      {u.is_active ? "ใช้งานปกติ" : "ถูกระงับ"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Family Caregiver Pairing */}
      <div className="grid lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleCreateLink}
          className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
        >
          <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
            <Link2 className="w-4 h-4 text-indigo-600" />
            จับคู่แจ้งเตือน LINE จากหลังบ้าน
          </h2>
          <p className="text-xs text-slate-500">
            กรณีผู้สูงอายุไม่สะดวกแจ้งรหัส 6 หลัก เจ้าหน้าที่สามารถจับคู่บัญชีผู้สูงอายุเข้ากับลูกหลานได้จากตรงนี้
          </p>

          <div className="space-y-3 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-slate-700">เลือกผู้สูงอายุ</label>
              <select
                required
                value={elderlyId}
                onChange={(e) => setElderlyId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 bg-white"
              >
                <option value="">-- เลือกบัญชีผู้สูงอายุ --</option>
                {elderlyUsers.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.display_name} (รหัส: {e.family_code || "-"})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-slate-700">
                เลือกลูกหลาน / ผู้ดูแลที่จะรับแจ้งเตือน LINE
              </label>
              <select
                required
                value={caregiverId}
                onChange={(e) => setCaregiverId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 bg-white"
              >
                <option value="">-- เลือกบัญชีผู้ดูแล --</option>
                {caregiverUsers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.display_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-slate-700">ความสัมพันธ์</label>
              <input
                type="text"
                value={relationship}
                onChange={(e) => setRelationship(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer transition-colors"
            >
              บันทึกการจับคู่ครอบครัว
            </button>
          </div>
        </form>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <h2 className="font-display font-bold text-base text-slate-900">
            รายการคู่ผูกแจ้งเตือน LINE ปัจจุบัน ({links.length} คู่)
          </h2>

          {links.length === 0 ? (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-8 text-center text-xs text-slate-500">
              ยังไม่มีการผูกคู่ผู้สูงอายุกับผู้ดูแลในระบบ
            </div>
          ) : (
            <div className="space-y-2.5">
              {links.map((lk) => (
                <div
                  key={lk.id}
                  className="rounded-xl border border-slate-200 p-3.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-slate-900">
                      ผู้สูงอายุ: {lk.elderly_name}{" "}
                      <span className="text-slate-400">→</span> แจ้งเตือนไปหา LINE:{" "}
                      <span className="text-indigo-700">{lk.caregiver_name}</span>
                    </div>
                    <div className="text-slate-500 mt-0.5">
                      ความสัมพันธ์: {lk.relationship} • รหัสครอบครัว:{" "}
                      <span className="font-mono">{lk.elderly_family_code || "-"}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteLink(lk.id)}
                    title="ยกเลิกการผูก"
                    className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
