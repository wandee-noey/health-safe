"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  BellRing,
  CheckCircle2,
  MapPin,
  Phone,
  ShieldCheck,
} from "lucide-react";
import type { SosAlertRecord } from "@/lib/types";

export function AdminSosTableClient({ alerts }: { alerts: SosAlertRecord[] }) {
  const router = useRouter();
  const [filter, setFilter] = useState<"all" | "active" | "resolved">("all");
  const [busyId, setBusyId] = useState<number | null>(null);

  async function updateSos(id: number, status: "acknowledged" | "resolved") {
    setBusyId(id);
    try {
      await fetch(`/api/sos/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  const filtered = alerts.filter((a) => {
    if (filter === "active") return a.status !== "resolved";
    if (filter === "resolved") return a.status === "resolved";
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        {(
          [
            { key: "all", label: `ทั้งหมด (${alerts.length})` },
            {
              key: "active",
              label: `กำลังดำเนินการ (${alerts.filter((a) => a.status !== "resolved").length})`,
            },
            {
              key: "resolved",
              label: `ปิดเคสแล้ว (${alerts.filter((a) => a.status === "resolved").length})`,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
              filter === tab.key
                ? "bg-indigo-600 text-white"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
          <ShieldCheck className="w-10 h-10 text-emerald-500 mx-auto" />
          <div className="font-display font-bold text-base text-slate-900">
            ไม่มีเหตุฉุกเฉินในหมวดนี้
          </div>
          <p className="text-xs text-slate-500">
            ระบบจะอัปเดตอัตโนมัติทันทีเมื่อผู้สูงอายุกดปุ่ม SOS จากหน้าเว็บหรือจาก LINE OA
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((sos) => {
            const hasGps = sos.latitude !== null && sos.longitude !== null;
            const mapsUrl = hasGps
              ? `https://www.google.com/maps?q=${sos.latitude},${sos.longitude}`
              : null;

            return (
              <div
                key={sos.id}
                className={`bg-white rounded-2xl border p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                  sos.status === "pending"
                    ? "border-red-300 ring-2 ring-red-100"
                    : sos.status === "acknowledged"
                    ? "border-amber-300"
                    : "border-slate-200"
                }`}
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                        sos.status === "pending"
                          ? "bg-red-100 text-red-700"
                          : sos.status === "acknowledged"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      <BellRing className="w-3.5 h-3.5" />
                      {sos.status === "pending"
                        ? "รอการตอบรับด่วน"
                        : sos.status === "acknowledged"
                        ? "กำลังเข้าช่วยเหลือ"
                        : "ปิดเคสเรียบร้อย"}
                    </span>
                    <span className="font-display font-bold text-base text-slate-900">
                      {sos.elderly_name || `ผู้สูงอายุ #${sos.elderly_id}`}
                    </span>
                    <span className="text-xs font-mono text-slate-400">
                      {new Date(sos.created_at).toLocaleString("th-TH", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}{" "}
                      • ช่องทาง {sos.source.toUpperCase()}
                    </span>
                  </div>

                  <p className="text-sm text-slate-700">
                    {sos.message || "กดปุ่มขอความช่วยเหลือฉุกเฉิน SOS"}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                    {sos.elderly_phone && (
                      <a
                        href={`tel:${sos.elderly_phone}`}
                        className="inline-flex items-center gap-1 font-semibold text-slate-800 hover:underline"
                      >
                        <Phone className="w-3.5 h-3.5 text-emerald-600" />
                        {sos.elderly_phone}
                      </a>
                    )}
                    {sos.elderly_blood_type && (
                      <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold">
                        กรุ๊ปเลือด {sos.elderly_blood_type}
                      </span>
                    )}
                    {sos.elderly_chronic_note && (
                      <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200">
                        โรคประจำตัว/แพ้ยา: {sos.elderly_chronic_note}
                      </span>
                    )}
                    {mapsUrl && (
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-800"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        ดูพิกัดแผนที่ Google Maps ({Number(sos.latitude).toFixed(5)},{" "}
                        {Number(sos.longitude).toFixed(5)})
                      </a>
                    )}
                  </div>

                  {sos.acknowledged_by_name && (
                    <div className="text-xs text-slate-500">
                      ผู้รับเรื่อง:{" "}
                      <strong className="text-slate-700">
                        {sos.acknowledged_by_name}
                      </strong>
                    </div>
                  )}
                </div>

                {sos.status !== "resolved" && (
                  <div className="flex items-center gap-2 shrink-0">
                    {sos.status === "pending" && (
                      <button
                        type="button"
                        disabled={busyId === sos.id}
                        onClick={() => updateSos(sos.id, "acknowledged")}
                        className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold text-xs cursor-pointer transition-colors"
                      >
                        รับทราบเหตุแทนญาติ
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyId === sos.id}
                      onClick={() => updateSos(sos.id, "resolved")}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs cursor-pointer transition-colors"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      ปิดเคสปลอดภัยแล้ว
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
