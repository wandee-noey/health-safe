"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, HeartHandshake, User, Users } from "lucide-react";
import type { UserRecord } from "@/lib/types";

export function OnboardingFormClient({ user }: { user: UserRecord }) {
  const router = useRouter();
  const [role, setRole] = useState<"elderly" | "caregiver">(
    user.role === "caregiver" ? "caregiver" : "elderly"
  );
  const [displayName, setDisplayName] = useState(user.display_name);
  const [phone, setPhone] = useState(user.phone || "");
  const [bloodType, setBloodType] = useState(user.blood_type || "");
  const [chronicNote, setChronicNote] = useState(user.chronic_note || "");
  const [elderlyFamilyCode, setElderlyFamilyCode] = useState("");
  const [relationship, setRelationship] = useState("ลูกหลาน");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          displayName,
          phone,
          bloodType,
          chronicNote,
          elderlyFamilyCode,
          relationship,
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
        router.push(data.redirectTo || "/");
        router.refresh();
      }
    } catch {
      setError("เชื่อมต่อเซิร์ฟเวอร์ไม่ได้");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-3xl border border-[#d8e4df] p-6 sm:p-8 shadow-sm space-y-6"
    >
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
          <HeartHandshake className="w-6 h-6" />
        </div>
        <div>
          <h1 className="font-display font-bold text-xl text-[#11241d]">
            ตั้งค่าบทบาทการใช้งานครั้งแรก
          </h1>
          <p className="text-xs text-[#4e655d]">
            ตั้งค่าข้อมูลเริ่มต้นสำหรับบัญชี LINE ({user.display_name})
          </p>
        </div>
      </div>

      {/* Role Selector */}
      <div className="space-y-2">
        <label className="block text-sm font-semibold text-[#11241d]">
          เลือกบทบาทของคุณในระบบ
        </label>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setRole("elderly")}
            className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
              role === "elderly"
                ? "border-emerald-600 bg-emerald-50/80"
                : "border-slate-200 hover:border-slate-300"
            }`}
          >
            <User className="w-6 h-6 text-emerald-700 mb-1.5" />
            <div className="font-display font-bold text-base text-[#11241d]">
              ผู้สูงอายุ
            </div>
            <div className="text-xs text-[#4e655d] mt-0.5">
              กดปุ่มรายงานสุขภาพประจำวัน และกดปุ่มฉุกเฉิน SOS
            </div>
          </button>

          <button
            type="button"
            onClick={() => setRole("caregiver")}
            className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
              role === "caregiver"
                ? "border-sky-600 bg-sky-50/80"
                : "border-slate-200 hover:border-slate-300"
            }`}
          >
            <Users className="w-6 h-6 text-sky-700 mb-1.5" />
            <div className="font-display font-bold text-base text-[#11241d]">
              ญาติ / ผู้ดูแล
            </div>
            <div className="text-xs text-[#4e655d] mt-0.5">
              รับแจ้งเตือนทาง LINE OA และดูแลผู้สูงอายุในครอบครัว
            </div>
          </button>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="displayName"
            className="block text-xs font-semibold text-[#11241d] mb-1"
          >
            ชื่อที่แสดงในระบบ
          </label>
          <input
            id="displayName"
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-emerald-600"
          />
        </div>

        <div>
          <label
            htmlFor="phone"
            className="block text-xs font-semibold text-[#11241d] mb-1"
          >
            เบอร์โทรศัพท์ติดต่อฉุกเฉิน
          </label>
          <input
            id="phone"
            type="tel"
            placeholder="เช่น 081-234-5678"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-emerald-600"
          />
        </div>
      </div>

      {role === "elderly" ? (
        <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-4 space-y-3">
          <div className="text-xs font-semibold text-emerald-900">
            ข้อมูลสุขภาพเบื้องต้น (ไม่บังคับ — ช่วยให้ผู้ดูแลทราบข้อมูลเมื่อเกิดเหตุฉุกเฉิน)
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="bloodType"
                className="block text-xs text-slate-700 mb-1"
              >
                กรุ๊ปเลือด
              </label>
              <select
                id="bloodType"
                value={bloodType}
                onChange={(e) => setBloodType(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="">ไม่ระบุ</option>
                <option value="O">O</option>
                <option value="A">A</option>
                <option value="B">B</option>
                <option value="AB">AB</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label
                htmlFor="chronicNote"
                className="block text-xs text-slate-700 mb-1"
              >
                โรคประจำตัว / ยาที่ใช้ประจำ
              </label>
              <input
                id="chronicNote"
                type="text"
                placeholder="เช่น ความดันโลหิตสูง, แพ้ยาเพนิซิลลิน"
                value={chronicNote}
                onChange={(e) => setChronicNote(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-sky-50/70 border border-sky-200 p-4 space-y-3">
          <div className="text-xs font-semibold text-sky-950">
            ผูกบัญชีผู้สูงอายุด้วยรหัสครอบครัว 6 หลัก (กรอกตอนนี้หรือไปเพิ่มภายหลังได้)
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="familyCode"
                className="block text-xs text-slate-700 mb-1"
              >
                รหัสครอบครัว 6 หลัก (เช่น 849201)
              </label>
              <input
                id="familyCode"
                type="text"
                maxLength={12}
                placeholder="กรอกรหัส 6 หลัก"
                value={elderlyFamilyCode}
                onChange={(e) => setElderlyFamilyCode(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono"
              />
            </div>
            <div>
              <label
                htmlFor="relationship"
                className="block text-xs text-slate-700 mb-1"
              >
                ความสัมพันธ์
              </label>
              <input
                id="relationship"
                type="text"
                placeholder="เช่น ลูกสาว, หลานชาย"
                value={relationship}
                onChange={(e) => setRelationship(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              />
            </div>
          </div>
        </div>
      )}

      {error && (
        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={saving}
        className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold text-base flex items-center justify-center gap-2 shadow-sm cursor-pointer"
      >
        <CheckCircle2 className="w-5 h-5" />
        {saving ? "กำลังบันทึกข้อมูล..." : "บันทึกและเข้าใช้งานระบบ"}
      </button>
    </form>
  );
}
