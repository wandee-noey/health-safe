"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, HeartPulse, Save, Users } from "lucide-react";
import type { UserRecord, UserRole } from "@/lib/types";

export function ProfileSettingsClient({ user }: { user: UserRecord }) {
  const router = useRouter();
  const [role, setRole] = useState<UserRole>(
    user.role === "elderly" ? "elderly" : "caregiver"
  );
  const [displayName, setDisplayName] = useState(user.display_name);
  const [phone, setPhone] = useState(user.phone || "");
  const [bloodType, setBloodType] = useState(user.blood_type || "");
  const [chronicNote, setChronicNote] = useState(user.chronic_note || "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          displayName,
          phone,
          bloodType,
          chronicNote,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        redirectTo?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || "บันทึกข้อมูลไม่สำเร็จ");
      } else {
        setMessage("บันทึกข้อมูลโปรไฟล์และบทบาทการใช้งานเรียบร้อยแล้ว");
        router.refresh();
        if (role !== user.role && data.redirectTo) {
          setTimeout(() => {
            router.push(data.redirectTo!);
            router.refresh();
          }, 500);
        }
      }
    } catch {
      setError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSave}
      className="bg-white rounded-3xl border border-[#d8e4df] p-6 sm:p-8 shadow-sm space-y-6"
    >
      <div className="flex items-center gap-4 border-b border-slate-100 pb-5">
        {user.picture_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.picture_url}
            alt={user.display_name}
            className="w-16 h-16 rounded-2xl object-cover border border-slate-200"
          />
        ) : (
          <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-display font-bold text-2xl">
            {user.display_name.slice(0, 1)}
          </div>
        )}
        <div>
          <h1 className="font-display font-bold text-2xl text-[#11241d]">
            ตั้งค่าโปรไฟล์และบทบาทของคุณ
          </h1>
          <p className="text-xs text-[#4e655d] mt-0.5">
            บัญชี LINE เชื่อมต่อแล้ว • สามารถปรับข้อมูลส่วนตัวหรือสลับบทบาทการใช้งานได้
          </p>
        </div>
      </div>

      {message && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-medium text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          {message}
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-medium text-red-800">
          {error}
        </div>
      )}

      {/* Role Selector (Elderly vs Caregiver ONLY) */}
      <div className="space-y-2.5">
        <label className="block text-sm font-display font-bold text-[#11241d]">
          บทบาทการใช้งานของบัญชีนี้
        </label>
        <div className="grid sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setRole("elderly")}
            className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
              role === "elderly"
                ? "border-emerald-600 bg-emerald-50/70 shadow-sm"
                : "border-slate-200 hover:border-slate-300 bg-white"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
                <HeartPulse className="w-5 h-5" />
              </div>
              <div>
                <div className="font-display font-bold text-base text-[#11241d]">
                  ผู้สูงอายุ
                </div>
                <div className="text-xs text-[#4e655d]">
                  ใช้งานหน้าปุ่มกดรายงานสุขภาพ & SOS
                </div>
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setRole("caregiver")}
            className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
              role === "caregiver"
                ? "border-sky-600 bg-sky-50/70 shadow-sm"
                : "border-slate-200 hover:border-slate-300 bg-white"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <div className="font-display font-bold text-base text-[#11241d]">
                  ลูกหลาน / ผู้ดูแล
                </div>
                <div className="text-xs text-[#4e655d]">
                  รับแจ้งเตือนทาง LINE & ดูแลคนในบ้าน
                </div>
              </div>
            </div>
          </button>
        </div>
        {user.family_code && role === "elderly" && (
          <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5">
            รหัสครอบครัว 6 หลักของคุณคือ{" "}
            <strong className="font-mono text-sm">{user.family_code}</strong>{" "}
            (ให้ลูกหลานนำไปกรอกผูกบัญชีในหน้าครอบครัวของฉัน)
          </div>
        )}
      </div>

      {/* Personal Info */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700">
            ชื่อที่ใช้แสดงผล
          </label>
          <input
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700">
            เบอร์โทรศัพท์ติดต่อฉุกเฉิน
          </label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="เช่น 081-234-5678"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>

      {role === "elderly" && (
        <div className="grid sm:grid-cols-3 gap-4 pt-1">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              กรุ๊ปเลือด
            </label>
            <select
              value={bloodType}
              onChange={(e) => setBloodType(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">ไม่ระบุ</option>
              <option value="A">A</option>
              <option value="B">B</option>
              <option value="AB">AB</option>
              <option value="O">O</option>
            </select>
          </div>
          <div className="sm:col-span-2 space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              โรคประจำตัว / ประวัติแพ้ยา (จะแนบไปกับการ์ดฉุกเฉิน SOS)
            </label>
            <input
              type="text"
              value={chronicNote}
              onChange={(e) => setChronicNote(e.target.value)}
              placeholder="เช่น ความดันโลหิตสูง, เบาหวาน, แพ้ยาเพนิซิลลิน"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>
      )}

      <div className="pt-2 flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-display font-semibold text-sm shadow-sm cursor-pointer transition-colors"
        >
          <Save className="w-4 h-4" />
          {saving ? "กำลังบันทึก..." : "บันทึกการตั้งค่า"}
        </button>
      </div>
    </form>
  );
}
