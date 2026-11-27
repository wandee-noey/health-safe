"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  BellRing,
  CalendarRange,
  CheckCircle2,
  Clock,
  HeartPulse,
  Loader2,
  MessageCircle,
  ShieldAlert,
  Stethoscope,
  TrendingUp,
  UserX,
} from "lucide-react";
import {
  formatDurationThai,
  type AdminDashboardAnalytics,
  type AdminRangePreset,
  type BpReadingPoint,
  type GroupPreference,
  type TrendGranularity,
} from "@/lib/admin-analytics";

interface AdminAnalyticsDashboardClientProps {
  analytics: AdminDashboardAnalytics;
}

const PRESET_OPTIONS: Array<{ key: AdminRangePreset; label: string }> = [
  { key: "7d", label: "7 วัน" },
  { key: "30d", label: "1 เดือน" },
  { key: "3m", label: "3 เดือน" },
  { key: "6m", label: "6 เดือน" },
  { key: "1y", label: "1 ปี" },
  { key: "all", label: "ทั้งหมด" },
];

const GROUP_OPTIONS: Array<{ key: TrendGranularity; label: string }> = [
  { key: "day", label: "รายวัน" },
  { key: "month", label: "รายเดือน" },
  { key: "year", label: "รายปี" },
];

const CHANNEL_COLORS: Record<"web" | "line_chat" | "liff", string> = {
  web: "#4f46e5",
  line_chat: "#10b981",
  liff: "#0ea5e9",
};

export function AdminAnalyticsDashboardClient({
  analytics,
}: AdminAnalyticsDashboardClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [fromInput, setFromInput] = useState(analytics.range.startDateKey);
  const [toInput, setToInput] = useState(analytics.range.endDateKey);
  const [hoveredBucketIdx, setHoveredBucketIdx] = useState<number | null>(null);
  const [selectedSeniorId, setSelectedSeniorId] = useState<string>("all");
  const [hoveredBpId, setHoveredBpId] = useState<string | null>(null);

  useEffect(() => {
    setFromInput(analytics.range.startDateKey);
    setToInput(analytics.range.endDateKey);
    setHoveredBucketIdx(null);
    setHoveredBpId(null);
  }, [
    analytics.range.startDateKey,
    analytics.range.endDateKey,
    analytics.range.preset,
    analytics.range.granularity,
  ]);

  function navigateWithParams(next: {
    range: AdminRangePreset;
    from?: string;
    to?: string;
    group?: GroupPreference;
  }) {
    const qs = new URLSearchParams();
    qs.set("range", next.range);
    if (next.range === "custom") {
      if (next.from) qs.set("from", next.from);
      if (next.to) qs.set("to", next.to);
    }
    if (next.group && next.group !== "auto") {
      qs.set("group", next.group);
    }
    startTransition(() => {
      router.push(`/admin?${qs.toString()}`, { scroll: false });
    });
  }

  function handlePresetClick(preset: AdminRangePreset) {
    navigateWithParams({ range: preset, group: "auto" });
  }

  function handleCustomSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!fromInput || !toInput) return;
    navigateWithParams({
      range: "custom",
      from: fromInput,
      to: toInput,
      group: "auto",
    });
  }

  function handleGroupClick(group: GroupPreference) {
    navigateWithParams({
      range: analytics.range.preset,
      from: analytics.range.preset === "custom" ? fromInput : undefined,
      to: analytics.range.preset === "custom" ? toInput : undefined,
      group,
    });
  }

  const { filtered, realtime, range } = analytics;
  const trendSeries = filtered.trendSeries;

  const trendSummary = useMemo(() => {
    const sos = trendSeries.reduce((sum, p) => sum + p.sos, 0);
    const total = filtered.totalLogsInRange + sos;
    const maxTotal = Math.max(1, ...trendSeries.map((p) => p.total));
    return {
      good: filtered.goodLogsInRange,
      unwell: filtered.unwellLogsInRange,
      sos,
      total,
      goodPercent:
        filtered.totalLogsInRange > 0
          ? Math.round((filtered.goodLogsInRange / filtered.totalLogsInRange) * 100)
          : 0,
      maxTotal,
    };
  }, [filtered.goodLogsInRange, filtered.unwellLogsInRange, filtered.totalLogsInRange, trendSeries]);

  const activeBucket =
    hoveredBucketIdx !== null && trendSeries[hoveredBucketIdx]
      ? trendSeries[hoveredBucketIdx]
      : null;

  // Panel 3: BP filter (available when individual readings mode)
  const seniorFilterOptions = useMemo(() => {
    const map = new Map<number, string>();
    for (const s of realtime.seniorStatuses) {
      map.set(s.id, s.displayName);
    }
    for (const r of filtered.bpReadings) {
      if (r.elderlyId !== null && !map.has(r.elderlyId)) {
        map.set(r.elderlyId, r.elderlyName);
      }
    }
    return [...map.entries()].map(([id, name]) => ({ id, name }));
  }, [realtime.seniorStatuses, filtered.bpReadings]);

  const filteredBp: BpReadingPoint[] = useMemo(() => {
    if (filtered.bpMode === "aggregated" || selectedSeniorId === "all") {
      return filtered.bpReadings;
    }
    const idNum = Number(selectedSeniorId);
    return filtered.bpReadings.filter((r) => r.elderlyId === idNum);
  }, [filtered.bpMode, filtered.bpReadings, selectedSeniorId]);

  const activeBp = useMemo(() => {
    if (filteredBp.length === 0) return null;
    if (hoveredBpId !== null) {
      return filteredBp.find((r) => r.id === hoveredBpId) ?? filteredBp[filteredBp.length - 1];
    }
    return filteredBp[filteredBp.length - 1];
  }, [filteredBp, hoveredBpId]);

  const bpStats = useMemo(() => {
    const abnormal =
      filtered.bpMode === "aggregated"
        ? filtered.abnormalBpCount
        : filteredBp.filter((r) => r.assessment !== "normal").length;
    const maxVal = Math.max(160, ...filteredBp.map((r) => (r.maxSystolic ?? r.systolic) + 15));
    const minVal = Math.min(50, ...filteredBp.map((r) => Math.max(30, r.diastolic - 15)));
    const yMax = Math.ceil(maxVal / 20) * 20;
    const yMin = Math.floor(minVal / 20) * 20;
    return { abnormal, yMin, yMax };
  }, [filtered.bpMode, filtered.abnormalBpCount, filteredBp]);

  // Panel 2: SOS in range
  const sosTotal = filtered.sos.totalCount;
  const sosPendingPct = sosTotal > 0 ? (filtered.sos.pendingCount / sosTotal) * 100 : 0;
  const sosAckPct = sosTotal > 0 ? (filtered.sos.acknowledgedCount / sosTotal) * 100 : 0;
  const sosResPct = sosTotal > 0 ? (filtered.sos.resolvedCount / sosTotal) * 100 : 0;

  // Panel 4: Channel Donut SVG math
  const totalChannelCount = filtered.channels.reduce((s, c) => s + c.count, 0);
  const donutRadius = 36;
  const donutCirc = 2 * Math.PI * donutRadius;
  const donutSegments = useMemo(() => {
    let offset = 0;
    return filtered.channels.map((ch) => {
      const frac = totalChannelCount > 0 ? ch.count / totalChannelCount : 0;
      const dash = frac * donutCirc;
      const seg = { ...ch, color: CHANNEL_COLORS[ch.key], dash, offset };
      offset += dash;
      return seg;
    });
  }, [filtered.channels, totalChannelCount, donutCirc]);

  const maxSymptomCount = Math.max(1, ...filtered.topSymptoms.map((s) => s.count));

  // Bar Chart SVG geometry
  const barW = 600;
  const barH = 212;
  const padL = 36;
  const padR = 14;
  const padT = 16;
  const padB = 32;
  const plotW = barW - padL - padR;
  const plotH = barH - padT - padB;
  const yCeiling = Math.max(4, Math.ceil(trendSummary.maxTotal / 2) * 2);
  const yTicks = [0, Math.round(yCeiling / 2), yCeiling];
  const xLabelStep = Math.max(1, Math.ceil(trendSeries.length / 7));

  // BP Line Chart SVG geometry
  const bpW = 600;
  const bpH = 212;
  const bpPadL = 40;
  const bpPadR = 24;
  const bpPadT = 16;
  const bpPadB = 32;
  const bpPlotW = bpW - bpPadL - bpPadR;
  const bpPlotH = bpH - bpPadT - bpPadB;
  const bpY = (val: number) =>
    bpPadT + ((bpStats.yMax - val) / Math.max(1, bpStats.yMax - bpStats.yMin)) * bpPlotH;
  const bpX = (idx: number, len: number) => {
    if (len <= 1) return bpPadL + bpPlotW / 2;
    const inset = len <= 3 ? bpPlotW * 0.14 : 18;
    const usable = bpPlotW - inset * 2;
    return bpPadL + inset + (idx / (len - 1)) * usable;
  };
  const bpLabelStep = Math.max(1, Math.ceil(filteredBp.length / 7));

  const sysPolyline = filteredBp
    .map((r, i) => `${bpX(i, filteredBp.length).toFixed(1)},${bpY(r.systolic).toFixed(1)}`)
    .join(" ");
  const diaPolyline = filteredBp
    .map((r, i) => `${bpX(i, filteredBp.length).toFixed(1)},${bpY(r.diastolic).toFixed(1)}`)
    .join(" ");

  const bpYTicks = useMemo(() => {
    const ticks: number[] = [];
    const step = bpStats.yMax - bpStats.yMin > 120 ? 40 : 20;
    for (let v = bpStats.yMin; v <= bpStats.yMax; v += step) {
      ticks.push(v);
    }
    return ticks;
  }, [bpStats.yMin, bpStats.yMax]);

  return (
    <section
      aria-label="แดชบอร์ดวิเคราะห์สุขภาพและความปลอดภัย"
      className={`space-y-5 transition-opacity ${isPending ? "opacity-75" : "opacity-100"}`}
    >
      {/* Unified Multi-Year Time Range & Granularity Control Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <CalendarRange className="w-4 h-4 text-indigo-600" />
              ช่วงเวลาย้อนหลัง:
            </span>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
              {range.label} • {range.granularityLabel}
            </span>
            {isPending && (
              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                กำลังโหลด...
              </span>
            )}
          </div>

          {/* Preset Range Pills */}
          <div className="inline-flex flex-wrap rounded-xl bg-slate-100 p-1 gap-0.5 text-xs font-semibold">
            {PRESET_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => handlePresetClick(opt.key)}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  range.preset === opt.key
                    ? "bg-white text-indigo-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Custom Multi-Year Date Range + Granularity Selector */}
        <div className="pt-2.5 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <form
            onSubmit={handleCustomSubmit}
            className="flex flex-wrap items-center gap-2 text-xs"
          >
            <span className="font-semibold text-slate-500">กำหนดเอง (กี่เดือน/ปีก็ได้):</span>
            <input
              type="date"
              aria-label="วันที่เริ่มต้น"
              value={fromInput}
              max={analytics.todayDateKey}
              onChange={(e) => setFromInput(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-800 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <span className="text-slate-400">ถึง</span>
            <input
              type="date"
              aria-label="วันที่สิ้นสุด"
              value={toInput}
              max={analytics.todayDateKey}
              onChange={(e) => setToInput(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-800 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold transition-colors cursor-pointer"
            >
              ดูช่วงนี้
            </button>
          </form>

          {/* Granularity Toggle */}
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-slate-500">จัดกลุ่มกราฟ:</span>
            <div className="inline-flex rounded-xl bg-slate-100 p-0.5 font-semibold">
              {GROUP_OPTIONS.map((opt) => {
                const allowed = range.allowedGranularities.includes(opt.key);
                const active = range.granularity === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    disabled={!allowed}
                    title={
                      !allowed
                        ? opt.key === "day"
                          ? "รายวันใช้ได้เมื่อช่วงเวลาไม่เกิน 90 วัน"
                          : "รายเดือนใช้ได้เมื่อช่วงเวลาไม่เกิน 5 ปี"
                        : `แสดงข้อมูลแบบ${opt.label}`
                    }
                    onClick={() => handleGroupClick(opt.key)}
                    className={`px-2.5 py-1 rounded-lg transition-colors ${
                      active
                        ? "bg-white text-indigo-700 shadow-xs"
                        : allowed
                        ? "text-slate-600 hover:text-slate-900 cursor-pointer"
                        : "text-slate-300 cursor-not-allowed"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Row 1: Health Trend Chart + SOS SLA Response */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Panel 1: Health Check-in Trend (Day / Month / Year) */}
        <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-indigo-600" />
                แนวโน้มการรายงานสุขภาพและเหตุฉุกเฉิน ({range.granularityLabel})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {range.label} • เปรียบเทียบรายงานสบายดี ไม่สบาย และแจ้งเหตุฉุกเฉิน SOS (หน่วย: ครั้ง)
              </p>
            </div>
            <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 tabular-nums">
              {trendSeries.length} {range.granularity === "day" ? "วัน" : range.granularity === "month" ? "เดือน" : "ปี"}
            </span>
          </div>

          {/* Interactive SVG Stacked Bar Chart */}
          <div className="relative">
            <svg
              viewBox={`0 0 ${barW} ${barH}`}
              className="w-full h-auto overflow-visible"
              role="img"
              aria-label={`กราฟแท่งแนวโน้มการรายงานสุขภาพ ${range.label} แบบ${range.granularityLabel}`}
            >
              {yTicks.map((tick) => {
                const y = padT + plotH - (tick / yCeiling) * plotH;
                return (
                  <g key={tick}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={barW - padR}
                      y2={y}
                      stroke={tick === 0 ? "#cbd5e1" : "#e2e8f0"}
                      strokeDasharray={tick === 0 ? undefined : "3 3"}
                    />
                    <text
                      x={padL - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-400 text-[10px] font-mono"
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}

              {trendSeries.map((point, idx) => {
                const slotW = plotW / Math.max(1, trendSeries.length);
                const bWidth = Math.min(34, Math.max(5, slotW * 0.62));
                const x = padL + idx * slotW + (slotW - bWidth) / 2;
                const goodH = (point.good / yCeiling) * plotH;
                const unwellH = (point.unwell / yCeiling) * plotH;
                const sosH = (point.sos / yCeiling) * plotH;
                const goodY = padT + plotH - goodH;
                const unwellY = goodY - unwellH;
                const sosY = unwellY - sosH;
                const isHovered = hoveredBucketIdx === idx;
                const showTick =
                  trendSeries.length <= 8 ||
                  idx === 0 ||
                  idx === trendSeries.length - 1 ||
                  idx % xLabelStep === 0;

                return (
                  <g
                    key={point.bucketKey}
                    onMouseEnter={() => setHoveredBucketIdx(idx)}
                    onMouseLeave={() => setHoveredBucketIdx(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={padL + idx * slotW}
                      y={padT}
                      width={slotW}
                      height={plotH}
                      fill={isHovered ? "rgba(79, 70, 229, 0.06)" : "transparent"}
                      rx={4}
                    />
                    {point.total === 0 && (
                      <rect
                        x={x}
                        y={padT + plotH - 2}
                        width={bWidth}
                        height={2}
                        rx={1}
                        fill="#e2e8f0"
                      />
                    )}
                    {point.good > 0 && (
                      <rect
                        x={x}
                        y={goodY}
                        width={bWidth}
                        height={goodH}
                        rx={point.unwell === 0 && point.sos === 0 ? 4 : 0}
                        fill={isHovered ? "#059669" : "#10b981"}
                      />
                    )}
                    {point.unwell > 0 && (
                      <rect
                        x={x}
                        y={unwellY}
                        width={bWidth}
                        height={unwellH}
                        rx={point.sos === 0 ? 4 : 0}
                        fill={isHovered ? "#d97706" : "#f59e0b"}
                      />
                    )}
                    {point.sos > 0 && (
                      <rect
                        x={x}
                        y={sosY}
                        width={bWidth}
                        height={sosH}
                        rx={4}
                        fill={isHovered ? "#b91c1c" : "#dc2626"}
                      />
                    )}
                    {showTick && (
                      <text
                        x={padL + idx * slotW + slotW / 2}
                        y={barH - 8}
                        textAnchor="middle"
                        className={`text-[10px] ${
                          isHovered ? "fill-indigo-700 font-semibold" : "fill-slate-400"
                        }`}
                      >
                        {point.shortLabel}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                สบายดี{" "}
                <strong className="font-mono text-slate-900 tabular-nums">
                  {trendSummary.good}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" />
                ไม่สบาย{" "}
                <strong className="font-mono text-slate-900 tabular-nums">
                  {trendSummary.unwell}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <span className="w-2.5 h-2.5 rounded-sm bg-red-600" />
                ฉุกเฉิน SOS{" "}
                <strong className="font-mono text-red-700 tabular-nums">
                  {trendSummary.sos}
                </strong>
              </span>
            </div>

            <div className="text-slate-500 tabular-nums">
              {activeBucket ? (
                <span className="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-800 font-medium">
                  <span>{activeBucket.fullLabel}:</span>
                  <span>สบายดี {activeBucket.good}</span>
                  <span>•</span>
                  <span>ไม่สบาย {activeBucket.unwell}</span>
                  <span>•</span>
                  <span className={activeBucket.sos > 0 ? "text-red-700 font-bold" : ""}>
                    SOS {activeBucket.sos}
                  </span>
                </span>
              ) : (
                <span>
                  รวมในช่วงนี้:{" "}
                  <strong className="text-slate-800">{trendSummary.total} ครั้ง</strong>
                  {filtered.totalLogsInRange > 0 && ` • ปกติ ${trendSummary.goodPercent}%`}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Panel 2: SOS Funnel & Response Time SLA */}
        <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                  <BellRing className="w-4 h-4 text-red-600" />
                  ประสิทธิภาพการรับมือเหตุ SOS
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  สถิติในช่วง: {range.label}
                </p>
              </div>
              <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded-lg bg-slate-100 text-slate-600 tabular-nums">
                {sosTotal} เคส
              </span>
            </div>

            {/* Real-time SOS Status Banner (3 distinct states: pending > ack > clear) */}
            {realtime.pendingSosCount > 0 ? (
              <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <div className="font-bold text-red-900">
                      มี {realtime.pendingSosCount} เคส SOS รอรับเรื่องด่วน
                      {realtime.acknowledgedSosCount > 0
                        ? ` (และกำลังช่วยอีก ${realtime.acknowledgedSosCount} เคส)`
                        : ""}
                    </div>
                    <div className="text-red-700 mt-0.5">
                      ค้างรอนานสุด{" "}
                      <strong className="tabular-nums">
                        {formatDurationThai(realtime.oldestPendingMinutes)}
                      </strong>{" "}
                      (สถานะสด ณ ตอนนี้)
                    </div>
                  </div>
                </div>
                <Link
                  href="/admin/sos"
                  className="shrink-0 px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
                >
                  จัดการ
                </Link>
              </div>
            ) : realtime.acknowledgedSosCount > 0 ? (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <BellRing className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <div className="font-bold text-amber-950">
                      มี {realtime.acknowledgedSosCount} เคส SOS กำลังเข้าช่วยเหลือ (ยังไม่ปิดเคส)
                    </div>
                    <div className="text-amber-800 mt-0.5">
                      ไม่มีเคสค้างรอรับใหม่ — ติดตามและกดปิดเคสเมื่อปลอดภัยแล้ว
                    </div>
                  </div>
                </div>
                <Link
                  href="/admin/sos"
                  className="shrink-0 px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
                >
                  ดูเคส
                </Link>
              </div>
            ) : (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800 flex items-center gap-2 font-medium">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ไม่มีเหตุฉุกเฉิน SOS ค้างในระบบขณะนี้
              </div>
            )}

            {/* 3-Stage Segmented Bar (Filtered by selected range) */}
            <div className="space-y-2">
              <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden flex">
                {sosPendingPct > 0 && (
                  <div
                    style={{ width: `${sosPendingPct}%` }}
                    className="bg-red-600 h-full"
                    title={`รอรับเรื่องด่วน: ${filtered.sos.pendingCount}`}
                  />
                )}
                {sosAckPct > 0 && (
                  <div
                    style={{ width: `${sosAckPct}%` }}
                    className="bg-amber-500 h-full"
                    title={`กำลังเข้าช่วยเหลือ: ${filtered.sos.acknowledgedCount}`}
                  />
                )}
                {sosResPct > 0 && (
                  <div
                    style={{ width: `${sosResPct}%` }}
                    className="bg-emerald-500 h-full"
                    title={`ปิดเคสแล้ว: ${filtered.sos.resolvedCount}`}
                  />
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-red-50/70 border border-red-100 p-2.5">
                  <div className="text-[11px] font-semibold text-red-700">รอรับด่วน</div>
                  <div className="font-display font-bold text-lg text-red-700 tabular-nums">
                    {filtered.sos.pendingCount}
                  </div>
                </div>
                <div className="rounded-xl bg-amber-50/70 border border-amber-100 p-2.5">
                  <div className="text-[11px] font-semibold text-amber-800">กำลังช่วย</div>
                  <div className="font-display font-bold text-lg text-amber-700 tabular-nums">
                    {filtered.sos.acknowledgedCount}
                  </div>
                </div>
                <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-2.5">
                  <div className="text-[11px] font-semibold text-emerald-800">ปิดเคสแล้ว</div>
                  <div className="font-display font-bold text-lg text-emerald-700 tabular-nums">
                    {filtered.sos.resolvedCount}
                  </div>
                </div>
              </div>
            </div>

            {/* SLA Response Metrics */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200 p-3 space-y-0.5">
                <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-indigo-600" />
                  เวลาตอบรับเฉลี่ย (MTTA)
                </div>
                <div className="font-display font-bold text-lg text-slate-900 tabular-nums">
                  {formatDurationThai(filtered.sos.avgAckMinutes)}
                </div>
                <div className="text-[11px] text-slate-400">
                  จากแจ้งเหตุถึงกดรับเรื่อง
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-3 space-y-0.5">
                <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  เวลาปิดเคสเฉลี่ย (MTTR)
                </div>
                <div className="font-display font-bold text-lg text-slate-900 tabular-nums">
                  {formatDurationThai(filtered.sos.avgResolveMinutes)}
                </div>
                <div className="text-[11px] text-slate-400">
                  {filtered.sos.resolvedCount > 0
                    ? `จาก ${filtered.sos.resolvedCount} เคสที่ปิดแล้ว`
                    : "ยังไม่มีเคสที่ปิดในช่วงนี้"}
                </div>
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              เกณฑ์เฝ้าระวัง: รับเรื่องภายใน <strong className="text-slate-700">≤ 5 นาที</strong>
            </span>
            <Link
              href="/admin/sos"
              className="font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
            >
              เปิดศูนย์เฝ้าระวัง
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Row 2: Blood Pressure Trend + Care Coverage / Channel Mix / Symptoms */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Panel 3: Blood Pressure Trend & Clinical Thresholds */}
        <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                <HeartPulse className="w-4 h-4 text-rose-600" />
                แนวโน้มความดันโลหิต &amp; เกณฑ์เฝ้าระวัง (mmHg)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {filtered.bpMode === "aggregated"
                  ? `รวมค่าเฉลี่ย${range.granularity === "year" ? "รายปี" : "รายเดือน"} (ข้อมูลหนาแน่นในช่วง ${range.label})`
                  : `เส้นประแดง = เกณฑ์ความดันสูง (SYS ≥ 140 / DIA ≥ 90 mmHg) • ${range.label}`}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {bpStats.abnormal > 0 && (
                <span className="px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold tabular-nums">
                  เกินเกณฑ์ {bpStats.abnormal} ครั้ง
                </span>
              )}
              {filtered.bpMode === "readings" && (
                <select
                  aria-label="เลือกดูความดันโลหิตตามผู้สูงอายุ"
                  value={selectedSeniorId}
                  onChange={(e) => {
                    setSelectedSeniorId(e.target.value);
                    setHoveredBpId(null);
                  }}
                  className="text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="all">ผู้สูงอายุทุกคน ({filtered.bpReadings.length})</option>
                  {seniorFilterOptions.map((opt) => (
                    <option key={opt.id} value={String(opt.id)}>
                      {opt.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {filteredBp.length === 0 ? (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-10 text-center text-xs text-slate-500">
              ไม่มีข้อมูลการบันทึกค่าความดันโลหิตในช่วงเวลาที่เลือก
            </div>
          ) : (
            <div className="space-y-3">
              <svg
                viewBox={`0 0 ${bpW} ${bpH}`}
                className="w-full h-auto overflow-visible"
                role="img"
                aria-label="กราฟเส้นแนวโน้มค่าความดันโลหิตตัวบนและตัวล่าง"
              >
                {bpStats.yMax >= 140 && (
                  <rect
                    x={bpPadL}
                    y={bpPadT}
                    width={bpPlotW}
                    height={Math.max(0, bpY(140) - bpPadT)}
                    fill="rgba(225, 29, 72, 0.06)"
                  />
                )}

                {bpYTicks.map((tick) => {
                  const y = bpY(tick);
                  return (
                    <g key={tick}>
                      <line
                        x1={bpPadL}
                        y1={y}
                        x2={bpW - bpPadR}
                        y2={y}
                        stroke="#e2e8f0"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={bpPadL - 8}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-slate-400 text-[10px] font-mono"
                      >
                        {tick}
                      </text>
                    </g>
                  );
                })}

                {140 >= bpStats.yMin && 140 <= bpStats.yMax && (
                  <g>
                    <line
                      x1={bpPadL}
                      y1={bpY(140)}
                      x2={bpW - bpPadR}
                      y2={bpY(140)}
                      stroke="#e11d48"
                      strokeWidth={1.25}
                      strokeDasharray="5 4"
                    />
                    <text
                      x={bpW - bpPadR - 2}
                      y={bpY(140) - 4}
                      textAnchor="end"
                      className="fill-rose-600 text-[9.5px] font-semibold"
                    >
                      เกณฑ์สูง 140 mmHg
                    </text>
                  </g>
                )}

                {90 >= bpStats.yMin && 90 <= bpStats.yMax && (
                  <g>
                    <line
                      x1={bpPadL}
                      y1={bpY(90)}
                      x2={bpW - bpPadR}
                      y2={bpY(90)}
                      stroke="#f59e0b"
                      strokeWidth={1.1}
                      strokeDasharray="4 4"
                    />
                    <text
                      x={bpW - bpPadR - 2}
                      y={bpY(90) - 4}
                      textAnchor="end"
                      className="fill-amber-600 text-[9.5px] font-semibold"
                    >
                      90 mmHg (DIA สูง / SYS ต่ำ)
                    </text>
                  </g>
                )}

                {filteredBp.length > 1 && (
                  <>
                    <polyline
                      fill="none"
                      stroke="#e11d48"
                      strokeWidth={2.25}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={sysPolyline}
                    />
                    <polyline
                      fill="none"
                      stroke="#4f46e5"
                      strokeWidth={2.25}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={diaPolyline}
                    />
                  </>
                )}

                {filteredBp.map((reading, idx) => {
                  const x = bpX(idx, filteredBp.length);
                  const ySys = bpY(reading.systolic);
                  const yDia = bpY(reading.diastolic);
                  const isAbnormal = reading.assessment !== "normal";
                  const isActive = activeBp?.id === reading.id;
                  const showValLabels = filteredBp.length <= 12 || isActive;
                  const showXTick =
                    filteredBp.length <= 8 ||
                    idx === 0 ||
                    idx === filteredBp.length - 1 ||
                    idx % bpLabelStep === 0;

                  return (
                    <g
                      key={reading.id}
                      onMouseEnter={() => setHoveredBpId(reading.id)}
                      onClick={() => setHoveredBpId(reading.id)}
                      className="cursor-pointer"
                    >
                      <line
                        x1={x}
                        y1={ySys}
                        x2={x}
                        y2={yDia}
                        stroke={isAbnormal ? "#fda4af" : "#cbd5e1"}
                        strokeWidth={isActive ? 2 : 1.25}
                        strokeDasharray="2 2"
                      />
                      {isAbnormal && (
                        <circle
                          cx={x}
                          cy={ySys}
                          r={isActive ? 10 : 8}
                          fill="rgba(225, 29, 72, 0.16)"
                        />
                      )}
                      <circle
                        cx={x}
                        cy={ySys}
                        r={isActive ? 5.5 : 4}
                        fill="#e11d48"
                        stroke="#ffffff"
                        strokeWidth={2}
                      />
                      {showValLabels && (
                        <text
                          x={x}
                          y={ySys - 9}
                          textAnchor="middle"
                          className={`text-[10px] font-mono font-bold ${
                            isAbnormal ? "fill-rose-700" : "fill-slate-700"
                          }`}
                        >
                          {reading.systolic}
                        </text>
                      )}
                      <circle
                        cx={x}
                        cy={yDia}
                        r={isActive ? 5.5 : 4}
                        fill="#4f46e5"
                        stroke="#ffffff"
                        strokeWidth={2}
                      />
                      {showValLabels && (
                        <text
                          x={x}
                          y={yDia + 15}
                          textAnchor="middle"
                          className="text-[10px] font-mono font-semibold fill-indigo-700"
                        >
                          {reading.diastolic}
                        </text>
                      )}
                      {showXTick && (
                        <text
                          x={x}
                          y={bpH - 8}
                          textAnchor="middle"
                          className={`text-[10px] ${
                            isActive ? "fill-slate-900 font-semibold" : "fill-slate-400"
                          }`}
                        >
                          {reading.shortDate}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>

              {activeBp && (
                <div
                  className={`rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs ${
                    activeBp.assessment !== "normal"
                      ? "bg-rose-50/70 border-rose-200 text-rose-900"
                      : "bg-slate-50 border-slate-200 text-slate-700"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900">{activeBp.elderlyName}</span>
                    <span className="font-mono font-bold px-2 py-0.5 rounded-md bg-white border border-slate-200 tabular-nums">
                      {activeBp.systolic}/{activeBp.diastolic} mmHg
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-semibold ${
                        activeBp.assessment === "high"
                          ? "bg-rose-600 text-white"
                          : activeBp.assessment === "low"
                          ? "bg-amber-500 text-white"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {activeBp.assessment === "high"
                        ? activeBp.maxSystolic
                          ? `พบค่าสูง (สูงสุด ${activeBp.maxSystolic} mmHg)`
                          : "ความดันสูงกว่าเกณฑ์"
                        : activeBp.assessment === "low"
                        ? "ความดันต่ำกว่าเกณฑ์"
                        : "อยู่ในเกณฑ์ปกติ"}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono">
                    {activeBp.shortDate} • {activeBp.source.toUpperCase()}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-slate-500">
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-600" />
                ตัวบน (SYS)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-600" />
                ตัวล่าง (DIA)
              </span>
            </div>
            <span>คลิกหรือชี้จุดเพื่อดูรายละเอียด</span>
          </div>
        </div>

        {/* Panel 4: Care Coverage (Live) + Channel Mix & Top Symptoms (In Range) */}
        <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-5">
          {/* 4A: Care Coverage (Always live safety indicator) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                <Activity className="w-4 h-4 text-emerald-600" />
                ความครอบคลุมการดูแล &amp; ช่องทางใช้งาน
              </h2>
              <span
                className={`text-xs font-mono font-bold px-2 py-0.5 rounded-full tabular-nums ${
                  realtime.careCoverage.percent === 100
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-800 border border-amber-200"
                }`}
              >
                ผูกดูแล {realtime.careCoverage.linkedElderlyCount}/
                {realtime.careCoverage.totalElderlyCount} ({realtime.careCoverage.percent}%)
              </span>
            </div>

            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                style={{ width: `${realtime.careCoverage.percent}%` }}
                className={`h-full rounded-full ${
                  realtime.careCoverage.percent === 100
                    ? "bg-emerald-500"
                    : "bg-amber-500"
                }`}
              />
            </div>

            {realtime.careCoverage.unlinkedSeniors.length > 0 && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex items-start justify-between gap-2.5">
                <div className="flex items-start gap-2 text-xs text-amber-950">
                  <UserX className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">
                      ผู้สูงอายุยังไม่มีญาติผูกรับแจ้งเตือน LINE:
                    </div>
                    <div className="text-amber-800 mt-0.5">
                      {realtime.careCoverage.unlinkedSeniors
                        .map(
                          (s) =>
                            `${s.displayName}${s.familyCode ? ` (${s.familyCode})` : ""}`
                        )
                        .join(", ")}
                    </div>
                  </div>
                </div>
                <Link
                  href="/admin/users"
                  className="shrink-0 text-xs font-semibold text-amber-900 bg-white border border-amber-300 hover:bg-amber-100 px-2.5 py-1 rounded-lg"
                >
                  จับคู่ →
                </Link>
              </div>
            )}
          </div>

          {/* 4B: Channel Mix Donut + LINE Delivery Rate (Filtered by selected range) */}
          <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center gap-4">
            <div className="relative w-24 h-24 shrink-0">
              <svg
                viewBox="0 0 96 96"
                className="w-24 h-24 -rotate-90"
                role="img"
                aria-label="สัดส่วนช่องทางการรายงานสุขภาพ"
              >
                <circle
                  cx="48"
                  cy="48"
                  r={donutRadius}
                  fill="none"
                  stroke="#f1f5f9"
                  strokeWidth="12"
                />
                {donutSegments.map((seg) =>
                  seg.dash > 0 ? (
                    <circle
                      key={seg.key}
                      cx="48"
                      cy="48"
                      r={donutRadius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="12"
                      strokeDasharray={`${seg.dash} ${donutCirc - seg.dash}`}
                      strokeDashoffset={-seg.offset}
                    />
                  ) : null
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display font-bold text-base text-slate-900 tabular-nums leading-none">
                  {totalChannelCount}
                </span>
                <span className="text-[10px] text-slate-400">รายการ</span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-2">
              {filtered.channels.map((ch) => (
                <div key={ch.key} className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-2 text-slate-700">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: CHANNEL_COLORS[ch.key] }}
                    />
                    {ch.label}
                  </span>
                  <span className="font-mono text-slate-600 tabular-nums">
                    <strong className="text-slate-900">{ch.count}</strong> ({ch.percent}%)
                  </span>
                </div>
              ))}

              <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1 text-slate-500">
                  <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                  อัตราแจ้งเตือน LINE สำเร็จ
                </span>
                <span className="font-mono font-bold text-emerald-700 tabular-nums">
                  {filtered.lineDelivery.percent}% ({filtered.lineDelivery.notifiedCount}/
                  {filtered.lineDelivery.totalEvents})
                </span>
              </div>
            </div>
          </div>

          {/* 4C: Top Recurring Symptoms in range */}
          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Stethoscope className="w-3.5 h-3.5 text-amber-600" />
                อาการไม่สบายที่พบซ้ำบ่อย
              </div>
              <span className="text-[11px] text-slate-400">{range.label}</span>
            </div>

            {filtered.topSymptoms.length === 0 ? (
              <div className="text-xs text-slate-400 py-2">
                ไม่พบการรายงานอาการผิดปกติในช่วงเวลานี้
              </div>
            ) : (
              <div className="space-y-2">
                {filtered.topSymptoms.slice(0, 4).map((item) => {
                  const pct = Math.max(
                    12,
                    Math.round((item.count / maxSymptomCount) * 100)
                  );
                  return (
                    <div key={item.symptom} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-700 truncate pr-2">
                          {item.symptom}
                        </span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                          {item.count} ครั้ง
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          style={{ width: `${pct}%` }}
                          className="h-full rounded-full bg-amber-500"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
