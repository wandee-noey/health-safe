import {
  assessBloodPressure,
  type BloodPressureAssessment,
} from "./blood-pressure";

export type AdminRangePreset =
  | "7d"
  | "30d"
  | "3m"
  | "6m"
  | "1y"
  | "all"
  | "custom";

export type TrendGranularity = "day" | "month" | "year";
export type GroupPreference = "auto" | TrendGranularity;

export interface ResolvedRangeQuery {
  preset: AdminRangePreset;
  requestedGroup: GroupPreference;
  startDateKey: string | null; // YYYY-MM-DD (Bangkok) or null for unbounded "all"
  endDateKey: string; // YYYY-MM-DD (Bangkok, inclusive)
  startSql: string | null; // "YYYY-MM-DD 00:00:00"
  endExclusiveSql: string | null; // "<nextDay> 00:00:00"
  spanDays: number;
  label: string;
}

export interface TrendBucketPoint {
  bucketKey: string; // YYYY-MM-DD | YYYY-MM | YYYY
  shortLabel: string;
  fullLabel: string;
  good: number;
  unwell: number;
  sos: number;
  total: number;
}

export interface BpReadingPoint {
  id: string;
  elderlyId: number | null;
  elderlyName: string;
  systolic: number;
  diastolic: number;
  maxSystolic?: number;
  sampleCount?: number;
  assessment: BloodPressureAssessment;
  assessmentLabel: string;
  source: string;
  shortDate: string;
}

export interface SeniorOperationalStatus {
  id: number;
  displayName: string;
  familyCode: string | null;
  phone: string | null;
  chronicNote: string | null;
  caregiverCount: number;
  todayStatus: "good" | "unwell" | "missing";
  lastCheckInLabel: string | null;
  latestBp: {
    systolic: number;
    diastolic: number;
    assessment: BloodPressureAssessment;
  } | null;
  openSosStatus: "pending" | "acknowledged" | null;
}

export interface ChannelBreakdownItem {
  key: "web" | "line_chat" | "liff";
  label: string;
  count: number;
  percent: number;
}

export interface SymptomCountItem {
  symptom: string;
  count: number;
}

export interface AdminDashboardAnalytics {
  todayDateKey: string;
  range: {
    preset: AdminRangePreset;
    requestedGroup: GroupPreference;
    granularity: TrendGranularity;
    allowedGranularities: TrendGranularity[];
    startDateKey: string;
    endDateKey: string;
    spanDays: number;
    label: string;
    granularityLabel: string;
  };
  /** Always real-time (current state regardless of historical filter) */
  realtime: {
    elderlyCount: number;
    caregiverCount: number;
    totalLinks: number;
    todayGoodCount: number;
    todayUnwellCount: number;
    todayMissingCount: number;
    activeSosCount: number;
    pendingSosCount: number;
    acknowledgedSosCount: number;
    oldestPendingMinutes: number | null;
    careCoverage: {
      linkedElderlyCount: number;
      totalElderlyCount: number;
      percent: number;
      unlinkedSeniors: Array<{
        id: number;
        displayName: string;
        familyCode: string | null;
      }>;
    };
    seniorStatuses: SeniorOperationalStatus[];
  };
  /** Filtered by the selected historical time range */
  filtered: {
    totalLogsInRange: number;
    goodLogsInRange: number;
    unwellLogsInRange: number;
    trendSeries: TrendBucketPoint[];
    sos: {
      pendingCount: number;
      acknowledgedCount: number;
      resolvedCount: number;
      totalCount: number;
      avgAckMinutes: number | null;
      avgResolveMinutes: number | null;
    };
    lineDelivery: {
      notifiedCount: number;
      totalEvents: number;
      percent: number;
    };
    bpReadings: BpReadingPoint[];
    bpMode: "readings" | "aggregated";
    abnormalBpCount: number;
    channels: ChannelBreakdownItem[];
    topSymptoms: SymptomCountItem[];
  };
}

const BANGKOK_TZ = "Asia/Bangkok";
const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const THAI_MONTHS_SHORT = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
];

const dateKeyFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: BANGKOK_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const shortDateTimeFormatter = new Intl.DateTimeFormat("th-TH", {
  timeZone: BANGKOK_TZ,
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export function toDateSafe(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function toBangkokDateKey(value: Date | string): string {
  const d = toDateSafe(value);
  if (!d) return "";
  return dateKeyFormatter.format(d);
}

export function formatThaiDateTime(value: Date | string): string {
  const d = toDateSafe(value);
  if (!d) return "-";
  return shortDateTimeFormatter.format(d);
}

export function formatDateKeyThai(dateKey: string, includeYear = true): string {
  if (!DATE_KEY_REGEX.test(dateKey)) return dateKey;
  const [yStr, mStr, dStr] = dateKey.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  const monthLabel = THAI_MONTHS_SHORT[m - 1] ?? mStr;
  if (!includeYear) return `${d} ${monthLabel}`;
  const beShort = String(y + 543).slice(-2);
  return `${d} ${monthLabel} ${beShort}`;
}

export function formatMonthKeyThai(monthKey: string): string {
  const [yStr, mStr] = monthKey.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const monthLabel = THAI_MONTHS_SHORT[m - 1] ?? mStr;
  const beShort = String(y + 543).slice(-2);
  return `${monthLabel} ${beShort}`;
}

export function formatYearKeyThai(yearKey: string): string {
  const y = Number(yearKey);
  if (!Number.isFinite(y)) return yearKey;
  return `พ.ศ. ${y + 543}`;
}

export function formatDurationThai(minutes: number | null): string {
  if (minutes === null || !Number.isFinite(minutes) || minutes < 0) return "-";
  if (minutes < 1) {
    return `${Math.max(1, Math.round(minutes * 60))} วินาที`;
  }
  if (minutes < 60) {
    return `${minutes < 10 ? minutes.toFixed(1) : Math.round(minutes)} นาที`;
  }
  const hours = minutes / 60;
  if (hours < 24) {
    return `${hours.toFixed(1)} ชม.`;
  }
  const days = Math.floor(hours / 24);
  const remHours = Math.round(hours % 24);
  return remHours > 0 ? `${days} วัน ${remHours} ชม.` : `${days} วัน`;
}

function parseDateKeyUtc(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function formatUtcDateKey(dt: Date): string {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const dt = parseDateKeyUtc(dateKey);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return formatUtcDateKey(dt);
}

export function addMonthsToDateKey(dateKey: string, deltaMonths: number): string {
  const dt = parseDateKeyUtc(dateKey);
  const origDay = dt.getUTCDate();
  dt.setUTCDate(1);
  dt.setUTCMonth(dt.getUTCMonth() + deltaMonths);
  const maxDay = new Date(
    Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)
  ).getUTCDate();
  dt.setUTCDate(Math.min(origDay, maxDay));
  return formatUtcDateKey(dt);
}

export function diffDaysInclusive(startKey: string, endKey: string): number {
  const a = parseDateKeyUtc(startKey).getTime();
  const b = parseDateKeyUtc(endKey).getTime();
  return Math.max(1, Math.round((b - a) / 86400000) + 1);
}

function isValidDateKey(val: string | undefined): val is string {
  if (!val || !DATE_KEY_REGEX.test(val)) return false;
  const [y, m, d] = val.split("-").map(Number);
  if (y < 1990 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const check = new Date(Date.UTC(y, m - 1, d));
  return (
    check.getUTCFullYear() === y &&
    check.getUTCMonth() === m - 1 &&
    check.getUTCDate() === d
  );
}

export function parseAdminTimeRange(params: {
  range?: string;
  from?: string;
  to?: string;
  group?: string;
  now?: Date;
}): ResolvedRangeQuery {
  const now = params.now ?? new Date();
  const todayKey = toBangkokDateKey(now);

  const rawGroup = params.group;
  const requestedGroup: GroupPreference =
    rawGroup === "day" || rawGroup === "month" || rawGroup === "year"
      ? rawGroup
      : "auto";

  const validPresets: AdminRangePreset[] = [
    "7d",
    "30d",
    "3m",
    "6m",
    "1y",
    "all",
    "custom",
  ];
  let preset: AdminRangePreset = validPresets.includes(
    params.range as AdminRangePreset
  )
    ? (params.range as AdminRangePreset)
    : "30d";

  // Custom date range (any span — 1 day to 20+ years)
  if (preset === "custom" || (params.from && params.to && !params.range)) {
    const validFrom = isValidDateKey(params.from)
      ? params.from
      : addDaysToDateKey(todayKey, -29);
    const validTo = isValidDateKey(params.to) ? params.to : todayKey;
    const [startDateKey, endDateKey] =
      validFrom <= validTo ? [validFrom, validTo] : [validTo, validFrom];
    const spanDays = diffDaysInclusive(startDateKey, endDateKey);
    const nextDay = addDaysToDateKey(endDateKey, 1);
    return {
      preset: "custom",
      requestedGroup,
      startDateKey,
      endDateKey,
      startSql: `${startDateKey} 00:00:00`,
      endExclusiveSql: `${nextDay} 00:00:00`,
      spanDays,
      label: `${formatDateKeyThai(startDateKey)} – ${formatDateKeyThai(endDateKey)}`,
    };
  }

  if (preset === "all") {
    return {
      preset: "all",
      requestedGroup,
      startDateKey: null,
      endDateKey: todayKey,
      startSql: null,
      endExclusiveSql: null,
      spanDays: 30,
      label: "ทั้งหมดตั้งแต่เริ่มต้นระบบ",
    };
  }

  let startDateKey: string;
  let label: string;
  switch (preset) {
    case "7d":
      startDateKey = addDaysToDateKey(todayKey, -6);
      label = "ย้อนหลัง 7 วัน";
      break;
    case "3m":
      startDateKey = addMonthsToDateKey(todayKey, -3);
      label = "ย้อนหลัง 3 เดือน";
      break;
    case "6m":
      startDateKey = addMonthsToDateKey(todayKey, -6);
      label = "ย้อนหลัง 6 เดือน";
      break;
    case "1y":
      startDateKey = addMonthsToDateKey(todayKey, -12);
      label = "ย้อนหลัง 1 ปี";
      break;
    case "30d":
    default:
      preset = "30d";
      startDateKey = addDaysToDateKey(todayKey, -29);
      label = "ย้อนหลัง 1 เดือน (30 วัน)";
      break;
  }

  const spanDays = diffDaysInclusive(startDateKey, todayKey);
  const nextDay = addDaysToDateKey(todayKey, 1);

  return {
    preset,
    requestedGroup,
    startDateKey,
    endDateKey: todayKey,
    startSql: `${startDateKey} 00:00:00`,
    endExclusiveSql: `${nextDay} 00:00:00`,
    spanDays,
    label,
  };
}

export function resolveEffectiveGranularity(
  spanDays: number,
  requestedGroup: GroupPreference
): {
  granularity: TrendGranularity;
  allowed: TrendGranularity[];
  granularityLabel: string;
} {
  const allowed: TrendGranularity[] = [];
  if (spanDays <= 90) allowed.push("day");
  if (spanDays <= 1825) allowed.push("month"); // up to 5 years monthly = 60 bars
  allowed.push("year");

  let granularity: TrendGranularity;
  if (requestedGroup !== "auto" && allowed.includes(requestedGroup)) {
    granularity = requestedGroup;
  } else if (spanDays <= 45) {
    granularity = "day";
  } else if (spanDays <= 730) {
    granularity = "month";
  } else {
    granularity = "year";
  }

  const granularityLabel =
    granularity === "day"
      ? "รายวัน"
      : granularity === "month"
      ? "รายเดือน"
      : "รายปี";

  return { granularity, allowed, granularityLabel };
}

export function sqlDateFormatForGranularity(
  granularity: TrendGranularity
): string {
  if (granularity === "day") return "%Y-%m-%d";
  if (granularity === "month") return "%Y-%m";
  return "%Y";
}

export function fillTrendBuckets(params: {
  startDateKey: string;
  endDateKey: string;
  granularity: TrendGranularity;
  rows: Array<{ bucketKey: string; good: number; unwell: number }>;
  sosRows?: Array<{ bucketKey: string; sos: number }>;
}): TrendBucketPoint[] {
  const map = new Map<string, { good: number; unwell: number; sos: number }>();
  for (const r of params.rows) {
    map.set(r.bucketKey, { good: r.good, unwell: r.unwell, sos: 0 });
  }
  for (const s of params.sosRows ?? []) {
    const existing = map.get(s.bucketKey) ?? { good: 0, unwell: 0, sos: 0 };
    existing.sos += s.sos;
    map.set(s.bucketKey, existing);
  }

  const points: TrendBucketPoint[] = [];
  const startYear = Number(params.startDateKey.slice(0, 4));
  const endYear = Number(params.endDateKey.slice(0, 4));
  const crossesYear = startYear !== endYear;

  if (params.granularity === "day") {
    let cur = params.startDateKey;
    let safety = 0;
    while (cur <= params.endDateKey && safety < 120) {
      const b = map.get(cur) ?? { good: 0, unwell: 0, sos: 0 };
      points.push({
        bucketKey: cur,
        shortLabel: formatDateKeyThai(cur, crossesYear),
        fullLabel: formatDateKeyThai(cur, true),
        good: b.good,
        unwell: b.unwell,
        sos: b.sos,
        total: b.good + b.unwell + b.sos,
      });
      cur = addDaysToDateKey(cur, 1);
      safety += 1;
    }
    return points;
  }

  if (params.granularity === "month") {
    let y = startYear;
    let m = Number(params.startDateKey.slice(5, 7));
    const endM = Number(params.endDateKey.slice(5, 7));
    let safety = 0;
    while ((y < endYear || (y === endYear && m <= endM)) && safety < 80) {
      const key = `${y}-${String(m).padStart(2, "0")}`;
      const b = map.get(key) ?? { good: 0, unwell: 0, sos: 0 };
      const lbl = formatMonthKeyThai(key);
      points.push({
        bucketKey: key,
        shortLabel: lbl,
        fullLabel: lbl,
        good: b.good,
        unwell: b.unwell,
        sos: b.sos,
        total: b.good + b.unwell + b.sos,
      });
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
      safety += 1;
    }
    return points;
  }

  // Year granularity
  for (let y = startYear; y <= endYear && y - startYear < 50; y += 1) {
    const key = String(y);
    const b = map.get(key) ?? { good: 0, unwell: 0, sos: 0 };
    const lbl = formatYearKeyThai(key);
    points.push({
      bucketKey: key,
      shortLabel: lbl,
      fullLabel: lbl,
      good: b.good,
      unwell: b.unwell,
      sos: b.sos,
      total: b.good + b.unwell + b.sos,
    });
  }
  return points;
}

export interface RawBpRow {
  id: number;
  elderly_id: number;
  elderly_name: string;
  systolic: number;
  diastolic: number;
  source: string;
  created_at: Date | string;
}

export function buildBpSeries(
  rows: RawBpRow[],
  granularity: TrendGranularity
): {
  bpReadings: BpReadingPoint[];
  bpMode: "readings" | "aggregated";
  abnormalBpCount: number;
} {
  let abnormalBpCount = 0;
  for (const r of rows) {
    if (assessBloodPressure(r.systolic, r.diastolic).assessment !== "normal") {
      abnormalBpCount += 1;
    }
  }

  // Plot individual readings cleanly when <= 45 points
  if (rows.length <= 45) {
    const bpReadings: BpReadingPoint[] = rows.map((r) => {
      const ev = assessBloodPressure(r.systolic, r.diastolic);
      const dk = toBangkokDateKey(r.created_at);
      return {
        id: String(r.id),
        elderlyId: r.elderly_id,
        elderlyName: r.elderly_name || `#${r.elderly_id}`,
        systolic: r.systolic,
        diastolic: r.diastolic,
        assessment: ev.assessment,
        assessmentLabel: ev.label,
        source: r.source,
        shortDate: dk ? formatDateKeyThai(dk, false) : "-",
      };
    });
    return { bpReadings, bpMode: "readings", abnormalBpCount };
  }

  // For dense multi-month / multi-year BP datasets: aggregate by month or year
  const aggGranularity: "month" | "year" =
    granularity === "year" ? "year" : "month";
  const groups = new Map<
    string,
    {
      sysSum: number;
      diaSum: number;
      maxSys: number;
      count: number;
      hasHigh: boolean;
      hasLow: boolean;
    }
  >();

  for (const r of rows) {
    const dk = toBangkokDateKey(r.created_at);
    if (!dk) continue;
    const key = aggGranularity === "year" ? dk.slice(0, 4) : dk.slice(0, 7);
    const g = groups.get(key) ?? {
      sysSum: 0,
      diaSum: 0,
      maxSys: 0,
      count: 0,
      hasHigh: false,
      hasLow: false,
    };
    g.sysSum += r.systolic;
    g.diaSum += r.diastolic;
    g.maxSys = Math.max(g.maxSys, r.systolic);
    g.count += 1;
    const ev = assessBloodPressure(r.systolic, r.diastolic).assessment;
    if (ev === "high") g.hasHigh = true;
    if (ev === "low") g.hasLow = true;
    groups.set(key, g);
  }

  const bpReadings: BpReadingPoint[] = [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, g]) => {
      const avgSys = Math.round(g.sysSum / g.count);
      const avgDia = Math.round(g.diaSum / g.count);
      const avgEval = assessBloodPressure(avgSys, avgDia);
      const assessment: BloodPressureAssessment =
        avgEval.assessment !== "normal"
          ? avgEval.assessment
          : g.hasHigh
          ? "high"
          : g.hasLow
          ? "low"
          : "normal";
      const label =
        aggGranularity === "year"
          ? formatYearKeyThai(key)
          : formatMonthKeyThai(key);
      return {
        id: `agg-${key}`,
        elderlyId: null,
        elderlyName: `ค่าเฉลี่ย ${label} (${g.count} ครั้ง)`,
        systolic: avgSys,
        diastolic: avgDia,
        maxSystolic: g.maxSys,
        sampleCount: g.count,
        assessment,
        assessmentLabel:
          assessment === "high"
            ? `พบค่าสูงในงวดนี้ (สูงสุด ${g.maxSys} mmHg)`
            : assessment === "low"
            ? "พบค่าความดันต่ำในงวดนี้"
            : "ค่าเฉลี่ยอยู่ในเกณฑ์ปกติ",
        source: "AVG",
        shortDate: label,
      };
    });

  return { bpReadings, bpMode: "aggregated", abnormalBpCount };
}

export function extractTopSymptoms(
  symptomStrings: string[],
  limit = 6
): SymptomCountItem[] {
  const counts = new Map<string, number>();
  for (const raw of symptomStrings) {
    if (!raw) continue;
    const parts = raw
      .split(/[,،]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    for (const part of parts) {
      counts.set(part, (counts.get(part) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([symptom, count]) => ({ symptom, count }))
    .sort((a, b) => b.count - a.count || a.symptom.localeCompare(b.symptom, "th"))
    .slice(0, limit);
}

export function sortSeniorsByRisk(
  seniors: SeniorOperationalStatus[]
): SeniorOperationalStatus[] {
  const score = (s: SeniorOperationalStatus): number => {
    if (s.openSosStatus === "pending") return 0;
    if (s.todayStatus === "unwell") return 1;
    if (s.caregiverCount === 0) return 2;
    if (s.openSosStatus === "acknowledged") return 3;
    if (s.todayStatus === "missing") return 4;
    return 5;
  };
  return [...seniors].sort((a, b) => score(a) - score(b) || a.id - b.id);
}
