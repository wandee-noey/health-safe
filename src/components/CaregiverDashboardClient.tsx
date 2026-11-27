"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  Droplets,
  FileHeart,
  Link2,
  MapPin,
  Phone,
  Trash2,
  UserPlus,
} from "lucide-react";
import type { HealthLogRecord, SosAlertRecord, UserRecord } from "@/lib/types";

interface MonitoredSenior {
  link_id: number;
  relationship: string;
  elderly_id: number;
  display_name: string;
  picture_url: string | null;
  phone: string | null;
  family_code: string | null;
  blood_type: string | null;
  chronic_note: string | null;
  today_status: "good" | "unwell" | null;
  today_symptoms: string | null;
  today_bp: string | null;
  last_checkin_at: string | null;
}

interface CaregiverDashboardProps {
  user: UserRecord;
  seniors: MonitoredSenior[];
  logs: HealthLogRecord[];
  alerts: SosAlertRecord[];
}

function formatThaiTime(raw: string | null | undefined): string {
  if (!raw) return "ยังไม่มีประวัติ";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw);
  return d.toLocaleString("th-TH", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatSourceLabel(source: HealthLogRecord["source"]): string {
  if (source === "liff") return "แอป LINE";
  if (source === "line_chat") return "แชท LINE";
  return "หน้าเว็บ";
}

export function CaregiverDashboardClient({
  seniors,
  logs,
  alerts,
}: CaregiverDashboardProps) {
  const router = useRouter();
  const [familyCode, setFamilyCode] = useState("");
  const [relationship, setRelationship] = useState("ลูกหลาน");
  const [linking, setLinking] = useState(false);
  const [linkMessage, setLinkMessage] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [updatingSosId, setUpdatingSosId] = useState<number | null>(null);

  async function handleLinkSenior(e: React.FormEvent) {
    e.preventDefault();
    setLinking(true);
    setLinkMessage(null);
    try {
      const res = await fetch("/api/caregiver/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ familyCode, relationship }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        elderlyName?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setLinkMessage({
          ok: false,
          text: data.error || "ไม่สามารถผูกบัญชีได้",
        });
      } else {
        setLinkMessage({
          ok: true,
          text: `ผูกดูแล ${data.elderlyName} เรียบร้อยแล้ว ระบบจะส่งแจ้งเตือนเข้า LINE ของคุณอัตโนมัติ`,
        });
        setFamilyCode("");
        router.refresh();
      }
    } catch {
      setLinkMessage({ ok: false, text: "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้" });
    } finally {
      setLinking(false);
    }
  }

  async function handleUnlink(linkId: number) {
    await fetch(`/api/caregiver/link?id=${linkId}`, { method: "DELETE" });
    router.refresh();
  }

  async function updateSosStatus(
    sosId: number,
    status: "acknowledged" | "resolved"
  ) {
    setUpdatingSosId(sosId);
    try {
      await fetch(`/api/sos/${sosId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      router.refresh();
    } finally {
      setUpdatingSosId(null);
    }
  }

  const activeAlerts = alerts.filter((a) => a.status !== "resolved");
  const activeSosBySenior = new Set(activeAlerts.map((a) => a.elderly_id));

  return (
    <div className="space-y-8">
      {/* Quiet Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#dce5e0]">
        <div className="space-y-1">
          <h1 className="font-display font-semibold text-2xl sm:text-3xl text-[#14201b]">
            ครอบครัวของฉัน
          </h1>
          <p className="text-sm text-[#54665e]">
            สถานะเช็กอินสุขภาพรายวันและสัญญาณขอความช่วยเหลือของผู้สูงอายุที่ผูกไว้
          </p>
        </div>

        <div className="flex items-center gap-6 text-sm tabular-nums">
          <div>
            <div className="text-xs text-[#687a72]">ผู้สูงอายุที่ดูแล</div>
            <div className="font-display font-semibold text-xl text-[#14201b]">
              {seniors.length} ท่าน
            </div>
          </div>
          <div className="h-8 w-px bg-[#dce5e0]" />
          <div>
            <div className="text-xs text-[#687a72]">เหตุ SOS รอดำเนินการ</div>
            <div
              className={`font-display font-semibold text-xl ${
                activeAlerts.length > 0 ? "text-[#dc2626]" : "text-[#14201b]"
              }`}
            >
              {activeAlerts.length} เคส
            </div>
          </div>
        </div>
      </div>

      {/* Active SOS Alerts (Only appears when there is a real emergency) */}
      {activeAlerts.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-display font-semibold text-base text-[#b91c1c] flex items-center gap-2">
            <BellRing className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            สัญญาณขอความช่วยเหลือฉุกเฉินที่เปิดอยู่
          </h2>
          {activeAlerts.map((sos) => {
            const hasGps = sos.latitude !== null && sos.longitude !== null;
            return (
              <div
                key={sos.id}
                className={`rounded-2xl border-2 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white ${
                  sos.status === "pending"
                    ? "border-[#dc2626]"
                    : "border-[#d97706]"
                }`}
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium ${
                        sos.status === "pending"
                          ? "bg-[#dc2626] text-white"
                          : "bg-[#d97706] text-white"
                      }`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-white" />
                      {sos.status === "pending"
                        ? "รอรับเรื่องด่วน"
                        : `กำลังเข้าช่วยเหลือ (${
                            sos.acknowledged_by_name || "ผู้ดูแล"
                          })`}
                    </span>
                    <span className="font-display font-semibold text-lg text-[#14201b]">
                      {sos.elderly_name}
                    </span>
                    {sos.elderly_phone && (
                      <a
                        href={`tel:${sos.elderly_phone}`}
                        className="text-xs font-mono tabular-nums text-[#14201b] underline inline-flex items-center gap-1.5"
                      >
                        <Phone className="w-3.5 h-3.5 text-[#54665e]" strokeWidth={1.75} />
                        {sos.elderly_phone}
                      </a>
                    )}
                  </div>
                  <p className="text-sm text-[#2c3b35]">{sos.message}</p>
                  <div className="text-xs text-[#687a72] flex flex-wrap items-center gap-4 tabular-nums">
                    <span>เวลาแจ้งเหตุ {formatThaiTime(sos.created_at)}</span>
                    {hasGps && (
                      <a
                        href={`https://www.google.com/maps?q=${sos.latitude},${sos.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#b91c1c] font-medium underline inline-flex items-center gap-1.5"
                      >
                        <MapPin className="w-3.5 h-3.5" strokeWidth={1.75} />
                        ดูตำแหน่งบน Google Maps ({Number(sos.latitude).toFixed(4)},{" "}
                        {Number(sos.longitude).toFixed(4)})
                      </a>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0 w-full lg:w-auto">
                  {sos.status === "pending" && (
                    <button
                      type="button"
                      disabled={updatingSosId === sos.id}
                      onClick={() => updateSosStatus(sos.id, "acknowledged")}
                      className="flex-1 sm:flex-none h-10 px-4 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-sm font-medium cursor-pointer whitespace-nowrap transition-colors duration-150"
                    >
                      {updatingSosId === sos.id
                        ? "กำลังอัปเดต..."
                        : "รับเรื่องช่วยเหลือ"}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={updatingSosId === sos.id}
                    onClick={() => updateSosStatus(sos.id, "resolved")}
                    className="flex-1 sm:flex-none h-10 px-4 rounded-lg bg-[#047857] hover:bg-[#065f46] text-white text-sm font-medium cursor-pointer whitespace-nowrap transition-colors duration-150"
                  >
                    ปิดเคสปลอดภัยแล้ว
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Main Split: Senior Status Cards (The Moment) + Quiet Pairing Panel */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-4">
          <h2 className="font-display font-semibold text-base text-[#14201b]">
            ผู้สูงอายุในความดูแลของคุณ
          </h2>

          {seniors.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#dce5e0] p-6 text-sm text-[#54665e]">
              ยังไม่ได้ผูกบัญชีกับผู้สูงอายุ กรอกรหัสครอบครัว 6 หลักทางด้านขวาเพื่อเริ่มรับแจ้งเตือนทาง LINE
            </div>
          ) : (
            <div
              className={`grid gap-5 ${
                seniors.length === 1 ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2"
              }`}
            >
              {seniors.map((s) => {
                const hasSos = activeSosBySenior.has(s.elderly_id);

                // Semantic color system for the Signature Status Header & Card Border
                const theme = hasSos
                  ? {
                      border: "border-[#dc2626]",
                      headerBg: "bg-[#b91c1c] text-white",
                      dotBg: "bg-white",
                      statusLabel: "กำลังขอความช่วยเหลือฉุกเฉิน (SOS)",
                      statusIcon: BellRing,
                      tintSurface: "bg-[#fef2f2]",
                    }
                  : s.today_status === "good"
                  ? {
                      border: "border-[#059669]",
                      headerBg: "bg-[#047857] text-white",
                      dotBg: "bg-[#6ee7b7]",
                      statusLabel: "วันนี้รายงานแล้ว — สบายดี",
                      statusIcon: CheckCircle2,
                      tintSurface: "bg-[#ecfdf5]",
                    }
                  : s.today_status === "unwell"
                  ? {
                      border: "border-[#d97706]",
                      headerBg: "bg-[#b45309] text-white",
                      dotBg: "bg-[#fde68a]",
                      statusLabel: "วันนี้รายงานแล้ว — รู้สึกไม่ค่อยสบาย",
                      statusIcon: AlertTriangle,
                      tintSurface: "bg-[#fffbeb]",
                    }
                  : {
                      border: "border-[#2563eb]/60",
                      headerBg: "bg-[#1e3a8a] text-white",
                      dotBg: "bg-[#93c5fd]",
                      statusLabel: "วันนี้ยังไม่ได้กดรายงานสุขภาพ",
                      statusIcon: Clock,
                      tintSurface: "bg-[#eff6ff]",
                    };

                const StatusIcon = theme.statusIcon;

                return (
                  <div
                    key={s.link_id}
                    className={`bg-white rounded-2xl border-2 ${theme.border} overflow-hidden shadow-[0_2px_8px_rgba(0,0,0,0.04)] flex flex-col`}
                  >
                    {/* Signature Bold Status Bar */}
                    <div
                      className={`${theme.headerBg} px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${theme.dotBg}`}
                        />
                        <StatusIcon
                          className="w-4 h-4 shrink-0 opacity-95"
                          strokeWidth={1.75}
                        />
                        <span className="text-sm font-medium truncate">
                          {theme.statusLabel}
                        </span>
                      </div>
                      <span className="text-xs font-mono tabular-nums opacity-90 whitespace-nowrap">
                        {s.last_checkin_at
                          ? `ล่าสุด ${formatThaiTime(s.last_checkin_at)}`
                          : "รอเช็กอินแรก"}
                      </span>
                    </div>

                    {/* Card Body */}
                    <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
                      <div className="space-y-4">
                        {/* Senior Identity + Action */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3.5 min-w-0">
                            {s.picture_url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={s.picture_url}
                                alt={s.display_name}
                                className="w-12 h-12 rounded-xl object-cover border border-[#dce5e0] shrink-0"
                              />
                            ) : (
                              <div
                                className={`w-12 h-12 rounded-xl ${theme.tintSurface} text-[#14201b] flex items-center justify-center font-display font-semibold text-lg border border-black/5 shrink-0`}
                              >
                                {s.display_name.slice(0, 1).toUpperCase()}
                              </div>
                            )}

                            <div className="min-w-0">
                              <h3 className="font-display font-semibold text-xl text-[#14201b] truncate">
                                {s.display_name}
                              </h3>
                              <div className="text-xs text-[#54665e] flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                                <span>ความสัมพันธ์ {s.relationship}</span>
                                <span className="text-[#b8c7c0]">•</span>
                                <span className="font-mono tabular-nums">
                                  รหัส {s.family_code || "-"}
                                </span>
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleUnlink(s.link_id)}
                            title="ยกเลิกการผูกดูแล"
                            className="p-2 rounded-lg text-[#687a72] hover:text-[#dc2626] hover:bg-red-50 cursor-pointer transition-colors duration-150"
                          >
                            <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                          </button>
                        </div>

                        {/* Today's Symptoms / BP Callout if Unwell or BP logged */}
                        {(s.today_symptoms || s.today_bp) && (
                          <div
                            className={`rounded-xl px-3.5 py-2.5 text-xs ${theme.tintSurface} text-[#14201b] flex flex-wrap items-center gap-x-4 gap-y-1`}
                          >
                            {s.today_symptoms && (
                              <span>
                                <strong>อาการวันนี้:</strong> {s.today_symptoms}
                              </span>
                            )}
                            {s.today_bp && (
                              <span className="font-mono tabular-nums">
                                <strong>ความดัน:</strong> {s.today_bp} mmHg
                              </span>
                            )}
                          </div>
                        )}

                        {/* Scannable Medical & Phone Tiles */}
                        <div className="grid sm:grid-cols-3 gap-2.5">
                          <div className="rounded-xl bg-[#f7f9f8] border border-[#e6eeea] px-3.5 py-2.5">
                            <div className="text-[11px] text-[#687a72] flex items-center gap-1.5">
                              <Droplets className="w-3.5 h-3.5" strokeWidth={1.75} />
                              กรุ๊ปเลือด
                            </div>
                            <div className="font-display font-semibold text-base text-[#14201b] mt-0.5 tabular-nums">
                              {s.blood_type || "ไม่ระบุ"}
                            </div>
                          </div>

                          <div className="rounded-xl bg-[#f7f9f8] border border-[#e6eeea] px-3.5 py-2.5 sm:col-span-2">
                            <div className="text-[11px] text-[#687a72] flex items-center gap-1.5">
                              <FileHeart className="w-3.5 h-3.5" strokeWidth={1.75} />
                              โรคประจำตัว / ประวัติแพ้ยา
                            </div>
                            <div className="font-medium text-sm text-[#14201b] mt-0.5 truncate">
                              {s.chronic_note || "ไม่มีระบุ"}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Footer Call Bar */}
                      <div className="pt-3 border-t border-[#edf2ef] flex items-center justify-between gap-3">
                        <div className="text-xs text-[#54665e]">
                          เบอร์ติดต่อฉุกเฉิน{" "}
                          <span className="font-mono font-medium text-[#14201b] tabular-nums">
                            {s.phone || "ยังไม่ได้ระบุ"}
                          </span>
                        </div>
                        {s.phone && (
                          <a
                            href={`tel:${s.phone}`}
                            className="h-9 px-3.5 rounded-lg bg-[#f0f5f2] hover:bg-[#e2ece7] text-[#14201b] text-xs font-medium inline-flex items-center gap-1.5 transition-colors duration-150"
                          >
                            <Phone className="w-3.5 h-3.5 text-[#047857]" strokeWidth={1.75} />
                            โทรหาทันที
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Quiet Secondary Pairing Form */}
        <div className="lg:col-span-4">
          <form
            onSubmit={handleLinkSenior}
            className="bg-white rounded-2xl border border-[#dce5e0] p-5 space-y-4"
          >
            <div className="flex items-center gap-2 font-display font-semibold text-base text-[#14201b]">
              <UserPlus className="w-4 h-4 text-[#54665e]" strokeWidth={1.75} />
              เพิ่มผู้สูงอายุด้วยรหัส 6 หลัก
            </div>
            <p className="text-xs text-[#54665e] leading-relaxed">
              กรอกรหัสครอบครัว 6 หลักจากหน้าจอผู้สูงอายุครั้งแรกครั้งเดียวเพื่อรับแจ้งเตือนผ่าน LINE อัตโนมัติ
            </p>

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="cg-code"
                  className="block text-xs font-medium text-[#2c3b35] mb-1.5"
                >
                  รหัสครอบครัว 6 หลัก
                </label>
                <input
                  id="cg-code"
                  type="text"
                  required
                  placeholder="กรอกรหัส 6 หลัก"
                  value={familyCode}
                  onChange={(e) => setFamilyCode(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-lg border border-[#cad6d0] font-mono text-sm tabular-nums text-[#14201b] focus:outline-none focus:border-[#14201b]"
                />
              </div>

              <div>
                <label
                  htmlFor="cg-rel"
                  className="block text-xs font-medium text-[#2c3b35] mb-1.5"
                >
                  ความสัมพันธ์
                </label>
                <input
                  id="cg-rel"
                  type="text"
                  value={relationship}
                  onChange={(e) => setRelationship(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-lg border border-[#cad6d0] text-sm text-[#14201b] focus:outline-none focus:border-[#14201b]"
                />
              </div>
            </div>

            {linkMessage && (
              <div
                className={`rounded-lg p-3 text-xs ${
                  linkMessage.ok
                    ? "bg-[#ecfdf5] text-[#065f46] border border-[#a7f3d0]"
                    : "bg-[#fef2f2] text-[#991b1b] border border-[#fecaca]"
                }`}
              >
                {linkMessage.text}
              </div>
            )}

            <button
              type="submit"
              disabled={linking}
              className="w-full h-10 rounded-lg bg-[#14201b] hover:bg-[#243830] disabled:opacity-60 text-white text-sm font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors duration-150"
            >
              <Link2 className="w-4 h-4" strokeWidth={1.75} />
              {linking ? "กำลังเชื่อมต่อ..." : "ยืนยันผูกบัญชีผู้สูงอายุ"}
            </button>
          </form>
        </div>
      </div>

      {/* Health Log History (Mobile Cards + Desktop Table) */}
      <div className="bg-white rounded-2xl border border-[#dce5e0] p-4 sm:p-6 space-y-4">
        <h2 className="font-display font-semibold text-base text-[#14201b]">
          ประวัติการรายงานสุขภาพย้อนหลัง
        </h2>

        {/* Mobile Stacked Card List (< 640px) */}
        <div className="sm:hidden space-y-2.5">
          {logs.length === 0 ? (
            <div className="py-6 text-center text-xs text-[#687a72]">
              ยังไม่มีรายการบันทึกสุขภาพจากผู้สูงอายุ
            </div>
          ) : (
            logs.map((log) => (
              <div
                key={log.id}
                className="rounded-xl border border-[#e6eeea] p-3.5 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-sm text-[#14201b] truncate">
                    {log.elderly_name}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md font-medium whitespace-nowrap shrink-0 ${
                      log.status === "good"
                        ? "bg-[#ecfdf5] text-[#065f46]"
                        : "bg-[#fffbeb] text-[#92400e]"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        log.status === "good" ? "bg-[#059669]" : "bg-[#d97706]"
                      }`}
                    />
                    {log.status === "good" ? "สบายดี" : "ไม่ค่อยสบาย"}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#54665e]">
                  <span className="font-mono tabular-nums">
                    {formatThaiTime(log.created_at)}
                  </span>
                  {log.systolic && log.diastolic && (
                    <span className="font-mono tabular-nums font-medium text-[#14201b]">
                      ความดัน {log.systolic}/{log.diastolic} mmHg
                    </span>
                  )}
                  <span className="text-[#687a72]">
                    • {formatSourceLabel(log.source)}
                  </span>
                </div>
                {(log.symptoms || log.note) && (
                  <p className="text-[#2c3b35] break-words">
                    {[log.symptoms, log.note].filter(Boolean).join(" — ")}
                  </p>
                )}
              </div>
            ))
          )}
        </div>

        {/* Desktop Table (>= 640px) */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-[#e6eeea] text-xs text-[#687a72]">
                <th className="py-2.5 pr-4 font-medium">วันและเวลา</th>
                <th className="py-2.5 px-4 font-medium">ผู้สูงอายุ</th>
                <th className="py-2.5 px-4 font-medium">สถานะ</th>
                <th className="py-2.5 px-4 font-medium">อาการ / หมายเหตุ</th>
                <th className="py-2.5 px-4 font-medium">ความดันโลหิต</th>
                <th className="py-2.5 pl-4 font-medium">ช่องทาง</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0f4f2]">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-[#687a72]">
                    ยังไม่มีรายการบันทึกสุขภาพจากผู้สูงอายุ
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#fafcfb] transition-colors duration-150">
                    <td className="py-3 pr-4 text-xs font-mono tabular-nums text-[#54665e] whitespace-nowrap">
                      {formatThaiTime(log.created_at)}
                    </td>
                    <td className="py-3 px-4 font-medium text-[#14201b]">
                      {log.elderly_name}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-medium ${
                          log.status === "good"
                            ? "bg-[#ecfdf5] text-[#065f46]"
                            : "bg-[#fffbeb] text-[#92400e]"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            log.status === "good" ? "bg-[#059669]" : "bg-[#d97706]"
                          }`}
                        />
                        {log.status === "good" ? "สบายดี" : "ไม่ค่อยสบาย"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#2c3b35]">
                      {[log.symptoms, log.note].filter(Boolean).join(" — ") || "-"}
                    </td>
                    <td className="py-3 px-4 text-xs font-mono tabular-nums text-[#2c3b35]">
                      {log.systolic && log.diastolic
                        ? `${log.systolic}/${log.diastolic}`
                        : "-"}
                    </td>
                    <td className="py-3 pl-4 text-xs text-[#687a72]">
                      {formatSourceLabel(log.source)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
