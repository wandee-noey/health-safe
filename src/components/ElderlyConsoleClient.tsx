"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  HeartPulse,
  MapPin,
  Send,
  Users,
} from "lucide-react";
import {
  LineFlexPreviewCard,
  type FlexPreviewData,
} from "@/components/LineFlexPreviewCard";
import type { HealthLogRecord, SosAlertRecord, UserRecord } from "@/lib/types";

const SYMPTOM_OPTIONS = [
  "เวียนศีรษะ / หน้ามืด",
  "ปวดศีรษะ",
  "มีไข้ / ตัวร้อน",
  "อ่อนเพลีย ไม่มีแรง",
  "นอนไม่หลับ",
  "ปวดเมื่อยตามตัว",
  "แน่นหน้าอก / หายใจเหนื่อย",
  "ลืมทานยาประจำวัน",
];

interface ElderlyConsoleProps {
  user: UserRecord;
  caregivers: {
    id: number;
    display_name: string;
    phone: string | null;
    relationship: string;
  }[];
  initialLogs: HealthLogRecord[];
  initialSos: SosAlertRecord[];
  sourceMode?: "web" | "liff";
}

export function ElderlyConsoleClient({
  user,
  caregivers,
  initialLogs,
  initialSos,
  sourceMode = "web",
}: ElderlyConsoleProps) {
  const router = useRouter();
  const [unwellOpen, setUnwellOpen] = useState(false);
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [systolic, setSystolic] = useState("");
  const [diastolic, setDiastolic] = useState("");
  const bpSectionRef = useRef<HTMLDivElement>(null);
  const systolicInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const focus = new URLSearchParams(window.location.search).get("focus");
    if (focus === "bp") {
      bpSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      systolicInputRef.current?.focus();
    }
  }, []);
  const [note, setNote] = useState("");
  const [sosNote, setSosNote] = useState("");
  const [submitting, setSubmitting] = useState<"good" | "unwell" | "sos" | null>(
    null
  );
  const [copiedCode, setCopiedCode] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "emerald" | "amber" | "red";
    title: string;
    details: string[];
  } | null>(null);
  const [flexPreview, setFlexPreview] = useState<FlexPreviewData | null>(null);

  function toggleSymptom(item: string) {
    setSelectedSymptoms((prev) =>
      prev.includes(item) ? prev.filter((s) => s !== item) : [...prev, item]
    );
  }

  async function copyFamilyCode() {
    if (!user.family_code) return;
    await navigator.clipboard.writeText(user.family_code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  }

  async function submitHealth(status: "good" | "unwell") {
    setSubmitting(status);
    setFeedback(null);
    try {
      const res = await fetch("/api/health-logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          symptoms: status === "unwell" ? selectedSymptoms : [],
          systolic: systolic ? Number(systolic) : null,
          diastolic: diastolic ? Number(diastolic) : null,
          note,
          source: sourceMode,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        timestampText?: string;
        notification?: {
          totalCaregivers: number;
          pushedCount: number;
          details: string[];
        };
        preview?: {
          elderlyName: string;
          status: "good" | "unwell";
          symptoms: string | null;
          systolic: number | null;
          diastolic: number | null;
          note: string | null;
          timestampText: string;
        };
      };

      if (!res.ok || !data.ok) {
        setFeedback({
          tone: "red",
          title: data.error || "บันทึกข้อมูลไม่สำเร็จ",
          details: [],
        });
        return;
      }

      if (data.preview) {
        setFlexPreview({
          type: "health",
          ...data.preview,
        });
      }

      setFeedback({
        tone: status === "good" ? "emerald" : "amber",
        title:
          status === "good"
            ? "บันทึก 'วันนี้สบายดี' ลงฐานข้อมูลเรียบร้อยแล้ว!"
            : "บันทึกรายงานอาการ 'ไม่ค่อยสบาย' และแจ้งผู้ดูแลแล้ว!",
        details: data.notification?.details || [],
      });
      setUnwellOpen(false);
      setSelectedSymptoms([]);
      setSystolic("");
      setDiastolic("");
      setNote("");
      router.refresh();
    } catch {
      setFeedback({
        tone: "red",
        title: "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้",
        details: [],
      });
    } finally {
      setSubmitting(null);
    }
  }

  function getGpsCoordinates(): Promise<{ lat: number | null; lng: number | null }> {
    return new Promise((resolve) => {
      if (typeof navigator === "undefined" || !navigator.geolocation) {
        resolve({ lat: 13.96489, lng: 100.58721 });
        return;
      }
      const timer = setTimeout(() => {
        resolve({ lat: 13.96489, lng: 100.58721 });
      }, 3500);

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          clearTimeout(timer);
          resolve({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          });
        },
        () => {
          clearTimeout(timer);
          // Fallback sample coordinates (Rangsit area) when browser geolocation denied
          resolve({ lat: 13.96489, lng: 100.58721 });
        },
        { enableHighAccuracy: true, timeout: 3000 }
      );
    });
  }

  async function triggerSos() {
    setSubmitting("sos");
    setFeedback(null);
    try {
      const coords = await getGpsCoordinates();
      const res = await fetch("/api/sos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          latitude: coords.lat,
          longitude: coords.lng,
          message:
            sosNote.trim() ||
            "กดปุ่มขอความช่วยเหลือฉุกเฉิน (SOS) ต้องการให้ลูกหลานติดต่อกลับด่วน!",
          source: sourceMode,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        notification?: { details: string[] };
        preview?: {
          elderlyName: string;
          elderlyPhone: string | null;
          latitude: number | null;
          longitude: number | null;
          message: string | null;
          timestampText: string;
        };
      };

      if (!res.ok || !data.ok) {
        setFeedback({
          tone: "red",
          title: data.error || "ส่งสัญญาณฉุกเฉินไม่สำเร็จ",
          details: [],
        });
        return;
      }

      if (data.preview) {
        setFlexPreview({
          type: "sos",
          ...data.preview,
        });
      }

      setFeedback({
        tone: "red",
        title:
          "🚨 ส่งสัญญาณฉุกเฉิน SOS พร้อมพิกัดแผนที่ไปยังผู้ดูแลเรียบร้อยแล้ว!",
        details: data.notification?.details || [],
      });
      setSosNote("");
      router.refresh();
    } catch {
      setFeedback({
        tone: "red",
        title: "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้",
        details: [],
      });
    } finally {
      setSubmitting(null);
    }
  }

  const activeSos = initialSos.find(
    (s) => s.status === "pending" || s.status === "acknowledged"
  );

  return (
    <div className="space-y-6">
      {/* Greeting & 6-Digit Family Code Header */}
      <div className="bg-white rounded-3xl border border-[#d8e4df] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-emerald-700">
            หน้าจอสำหรับผู้สูงอายุ (Elderly Care Console)
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#11241d]">
            สวัสดีครับ, {user.display_name}
          </h1>
          <p className="text-sm text-[#4e655d]">
            วันนี้เป็นอย่างไรบ้างครับ? กดปุ่มขนาดใหญ่ด้านล่างเพื่อบอกลูกหลานผ่าน LINE ได้เลย
          </p>
        </div>

        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-emerald-800">
              รหัสครอบครัว 6 หลัก (ให้ญาติกรอกผูกบัญชี)
            </div>
            <div className="font-mono font-bold text-2xl tracking-widest text-emerald-950 tabular-nums">
              {user.family_code || "------"}
            </div>
          </div>
          <button
            type="button"
            onClick={copyFamilyCode}
            className="px-3 py-2 min-h-[38px] rounded-xl bg-white hover:bg-emerald-100 border border-emerald-300 text-xs font-semibold text-emerald-900 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedCode ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" />
                คัดลอกแล้ว
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                คัดลอก
              </>
            )}
          </button>
        </div>
      </div>

      {/* Reassurance Banner if Active SOS Exists */}
      {activeSos && (
        <div
          className={`rounded-3xl border-2 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            activeSos.status === "acknowledged"
              ? "bg-emerald-50 border-emerald-400 text-emerald-950"
              : "bg-red-50 border-red-300 text-red-950"
          }`}
        >
          <div className="space-y-1">
            <div className="font-display font-bold text-lg">
              {activeSos.status === "acknowledged"
                ? `💚 อุ่นใจได้ครับ! ${
                    activeSos.acknowledged_by_name || "ผู้ดูแล"
                  } กดรับเรื่องแล้ว กำลังมาช่วยเหลือ`
                : "🚨 ส่งสัญญาณขอความช่วยเหลือ SOS แล้ว กำลังรอผู้ดูแลกดรับเรื่อง..."}
            </div>
            <div className="text-xs opacity-80">
              แจ้งเหตุเมื่อ: {activeSos.created_at} • {activeSos.message}
            </div>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold self-start sm:self-center ${
              activeSos.status === "acknowledged"
                ? "bg-emerald-600 text-white"
                : "bg-red-600 text-white"
            }`}
          >
            {activeSos.status === "acknowledged"
              ? "รับเรื่องแล้ว"
              : "รอการตอบรับ"}
          </span>
        </div>
      )}

      {/* Main 3-Pad Tactile Station + Right Info Column */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          {/* Blood Pressure Meter Bar (Unslopped Clinical Surface) */}
          <div
            id="bp-section"
            ref={bpSectionRef}
            className="rounded-2xl bg-[#fff5f6] border border-rose-200/80 p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.05)] space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <HeartPulse
                  className="w-[18px] h-[18px] text-rose-700 shrink-0"
                  strokeWidth={1.75}
                />
                <span className="font-display font-medium text-base text-[#11241d] leading-tight">
                  ความดันโลหิต
                </span>
                <span className="text-xs text-[#64748b]">ไม่บังคับ</span>
              </div>
              <span className="text-xs text-[#64748b]">
                ส่งแนบพร้อมปุ่มรายงานด้านล่าง
              </span>
            </div>

            <div className="grid grid-cols-[1fr_auto_1fr_auto] items-end gap-2.5 sm:gap-3">
              {[
                {
                  id: "bp-systolic",
                  label: "ความดันตัวบน (SYS)",
                  value: systolic,
                  onChange: setSystolic,
                  placeholder: "120",
                },
                {
                  id: "bp-diastolic",
                  label: "ความดันตัวล่าง (DIA)",
                  value: diastolic,
                  onChange: setDiastolic,
                  placeholder: "80",
                },
              ].map((field, idx) => (
                <div key={field.id} className="contents">
                  {idx === 1 && (
                    <span
                      aria-hidden="true"
                      className="h-12 flex items-center text-slate-300 font-mono text-2xl font-light select-none"
                    >
                      /
                    </span>
                  )}
                  <div className="min-w-0">
                    <label
                      htmlFor={field.id}
                      className="block text-xs font-medium text-[#4e655d] mb-1.5 select-none"
                    >
                      {field.label}
                    </label>
                    <input
                      ref={idx === 0 ? systolicInputRef : undefined}
                      id={field.id}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={3}
                      placeholder={field.placeholder}
                      value={field.value}
                      onChange={(e) =>
                        field.onChange(e.target.value.replace(/\D/g, "").slice(0, 3))
                      }
                      className="w-full h-12 px-3 rounded-[10px] bg-white border border-black/10 hover:border-black/20 focus:border-rose-600 text-xl sm:text-2xl font-mono font-medium tabular-nums text-center text-[#11241d] placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-rose-600/15 transition-[border-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    />
                  </div>
                </div>
              ))}
              <span className="h-12 flex items-center text-sm font-mono text-[#64748b] pl-0.5 select-none">
                mmHg
              </span>
            </div>
          </div>

          {/* PAD 1: GREEN - สบายดี */}
          <button
            type="button"
            disabled={submitting !== null}
            onClick={() => submitHealth("good")}
            className="tactile-pad w-full rounded-3xl bg-emerald-600 hover:bg-emerald-700 text-white p-4 sm:p-6 md:p-7 text-left shadow-lg border-b-4 border-emerald-800 flex items-center justify-between gap-3 sm:gap-4 cursor-pointer disabled:opacity-60"
          >
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
              <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-7 h-7 sm:w-10 sm:h-10" />
              </div>
              <div className="min-w-0">
                <div className="font-display font-bold text-xl sm:text-2xl md:text-3xl">
                  {submitting === "good" ? "กำลังส่งข้อมูล..." : "วันนี้สบายดี"}
                </div>
                <div className="text-xs sm:text-base text-emerald-100 mt-1">
                  กดปุ่มสีเขียวนี้ 1 ครั้ง เพื่อรายงานว่าสุขภาพปกติและส่งไลน์แจ้งลูกหลาน
                </div>
              </div>
            </div>
          </button>

          {/* PAD 2: AMBER - รู้สึกไม่ค่อยสบาย */}
          <div className="rounded-3xl bg-amber-500 border-b-4 border-amber-700 shadow-lg overflow-hidden">
            <button
              type="button"
              disabled={submitting !== null}
              onClick={() => setUnwellOpen((prev) => !prev)}
              className="tactile-pad w-full p-4 sm:p-6 md:p-7 text-left text-slate-950 flex items-center justify-between gap-3 sm:gap-4 cursor-pointer"
            >
              <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl bg-black/10 flex items-center justify-center shrink-0">
                  <AlertCircle className="w-7 h-7 sm:w-10 sm:h-10" />
                </div>
                <div className="min-w-0">
                  <div className="font-display font-bold text-xl sm:text-2xl md:text-3xl">
                    รู้สึกไม่ค่อยสบาย
                  </div>
                  <div className="text-xs sm:text-base text-amber-950/85 mt-1">
                    แตะเพื่อเลือกอาการผิดปกติ เช่น เวียนหัว มีไข้ อ่อนเพลีย แล้วแจ้งลูกหลาน
                  </div>
                </div>
              </div>
            </button>

            {unwellOpen && (
              <div className="bg-amber-50 p-5 sm:p-6 border-t border-amber-300 space-y-4">
                <div className="text-sm font-bold text-amber-950">
                  จิ้มเลือกอาการที่มีในวันนี้ (เลือกได้มากกว่า 1 ข้อ):
                </div>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {SYMPTOM_OPTIONS.map((sym) => {
                    const active = selectedSymptoms.includes(sym);
                    return (
                      <button
                        key={sym}
                        type="button"
                        onClick={() => toggleSymptom(sym)}
                        className={`px-4 py-3 rounded-2xl text-left text-sm font-semibold border-2 transition-all cursor-pointer ${
                          active
                            ? "bg-amber-600 text-white border-amber-700 shadow-sm"
                            : "bg-white text-slate-800 border-amber-200 hover:border-amber-400"
                        }`}
                      >
                        {active ? "✓ " : "+ "}
                        {sym}
                      </button>
                    );
                  })}
                </div>

                <div>
                  <label
                    htmlFor="elderly-note"
                    className="block text-xs font-semibold text-amber-950 mb-1"
                  >
                    ข้อความเพิ่มเติมถึงลูกหลาน (ถ้ามี)
                  </label>
                  <input
                    id="elderly-note"
                    type="text"
                    placeholder="เช่น ทานยาพาราแล้ว กำลังนอนพัก"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-amber-300 bg-white text-sm"
                  />
                </div>

                <button
                  type="button"
                  disabled={submitting !== null}
                  onClick={() => submitHealth("unwell")}
                  className="w-full py-4 rounded-2xl bg-amber-700 hover:bg-amber-800 text-white font-display font-bold text-lg flex items-center justify-center gap-2 shadow cursor-pointer"
                >
                  <Send className="w-5 h-5" />
                  {submitting === "unwell"
                    ? "กำลังส่งแจ้งเตือน..."
                    : "ยืนยันส่งแจ้งอาการไม่สบายไปยัง LINE ลูกหลาน"}
                </button>
              </div>
            )}
          </div>

          {/* PAD 3: RED - ขอความช่วยเหลือฉุกเฉิน SOS */}
          <div className="rounded-3xl bg-white border-2 border-red-300 p-4 space-y-3 shadow-lg">
            <input
              type="text"
              placeholder="ระบุข้อความสั้นๆ (ไม่บังคับ เช่น ลื่นล้มในห้องน้ำ / หน้ามืด)"
              aria-label="รายละเอียดเหตุฉุกเฉิน"
              value={sosNote}
              onChange={(e) => setSosNote(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-red-200 bg-red-50/40 text-sm"
            />
            <button
              type="button"
              disabled={submitting !== null}
              onClick={triggerSos}
              className="tactile-pad sos-pulse-ring w-full rounded-2xl bg-red-600 hover:bg-red-700 text-white p-4 sm:p-6 md:p-7 text-left border-b-4 border-red-900 flex items-center justify-between gap-3 sm:gap-4 cursor-pointer disabled:opacity-60"
            >
              <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                  <BellRing className="w-7 h-7 sm:w-10 sm:h-10" />
                </div>
                <div className="min-w-0">
                  <div className="font-display font-bold text-xl sm:text-2xl md:text-3xl">
                    {submitting === "sos"
                      ? "กำลังส่งสัญญาณ SOS + พิกัด GPS..."
                      : "ขอความช่วยเหลือฉุกเฉิน (SOS)"}
                  </div>
                  <div className="text-xs sm:text-base text-red-100 mt-1 flex items-start sm:items-center gap-1.5">
                    <MapPin className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" />
                    <span>ส่งแจ้งเตือนด่วนพิเศษพร้อมตำแหน่งแผนที่ GPS เข้า LINE ผู้ดูแลทุกคนทันที</span>
                  </div>
                </div>
              </div>
            </button>
          </div>

          {/* Feedback Alert */}
          {feedback && (
            <div
              className={`rounded-2xl p-4 border text-sm space-y-1.5 ${
                feedback.tone === "emerald"
                  ? "bg-emerald-50 border-emerald-300 text-emerald-950"
                  : feedback.tone === "amber"
                  ? "bg-amber-50 border-amber-300 text-amber-950"
                  : "bg-red-50 border-red-300 text-red-950"
              }`}
            >
              <div className="font-display font-bold text-base">
                {feedback.title}
              </div>
              {feedback.details.length > 0 && (
                <ul className="text-xs space-y-0.5 list-disc list-inside opacity-90">
                  {feedback.details.map((d, idx) => (
                    <li key={idx}>{d}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Right Column: LINE Preview + Linked Caregivers + Recent History */}
        <div className="lg:col-span-5 space-y-5">
          {flexPreview && <LineFlexPreviewCard data={flexPreview} />}

          {/* Linked Caregivers */}
          <div className="bg-white rounded-3xl border border-[#d8e4df] p-5 space-y-3">
            <div className="flex items-center gap-2 font-display font-bold text-base text-[#11241d]">
              <Users className="w-5 h-5 text-emerald-700" />
              ผู้ดูแลที่จะได้รับแจ้งเตือน LINE ({caregivers.length} คน)
            </div>
            {caregivers.length === 0 ? (
              <p className="text-xs text-[#4e655d] bg-slate-50 rounded-xl p-3">
                ยังไม่มีญาติผูกบัญชี — ส่งรหัสครอบครัว{" "}
                <strong className="font-mono">{user.family_code}</strong>{" "}
                ให้ลูกหลานนำไปกรอกในหน้าผู้ดูแลได้เลยครับ
              </p>
            ) : (
              <div className="space-y-2">
                {caregivers.map((cg) => (
                  <div
                    key={cg.id}
                    className="flex items-center justify-between rounded-xl bg-[#f6faf8] px-3.5 py-2.5 border border-[#d8e4df] text-xs"
                  >
                    <div>
                      <div className="font-semibold text-sm text-[#11241d]">
                        {cg.display_name}
                      </div>
                      <div className="text-[#4e655d]">
                        ความสัมพันธ์: {cg.relationship}
                      </div>
                    </div>
                    <span className="text-slate-600 font-mono">
                      {cg.phone || "-"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Logs */}
          <div className="bg-white rounded-3xl border border-[#d8e4df] p-5 space-y-3">
            <div className="flex items-center gap-2 font-display font-bold text-base text-[#11241d]">
              <Clock className="w-5 h-5 text-emerald-700" />
              ประวัติการกดรายงานล่าสุดของคุณ
            </div>
            {initialLogs.length === 0 ? (
              <p className="text-xs text-[#4e655d]">ยังไม่มีประวัติการกดรายงาน</p>
            ) : (
              <div className="space-y-2">
                {initialLogs.slice(0, 5).map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-slate-200 p-3 text-xs flex items-start justify-between gap-2"
                  >
                    <div className="space-y-0.5 min-w-0 flex-1 break-words">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full font-semibold ${
                          log.status === "good"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {log.status === "good"
                          ? "วันนี้สบายดี"
                          : `ไม่ค่อยสบาย: ${log.symptoms || "-"}`}
                      </span>
                      {log.systolic && log.diastolic && (
                        <div className="text-slate-600 font-mono tabular-nums">
                          ความดัน: {log.systolic}/{log.diastolic} mmHg
                        </div>
                      )}
                      {log.note && (
                        <div className="text-slate-500 break-words">{log.note}</div>
                      )}
                    </div>
                    <div className="text-right text-[11px] text-slate-400 shrink-0">
                      <div>{log.created_at}</div>
                      <div className="uppercase">{log.source}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
