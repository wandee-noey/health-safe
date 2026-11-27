import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BellRing,
  CheckCircle2,
  Clock,
  DatabaseZap,
  HeartPulse,
  Link2,
  UserX,
  Users,
} from "lucide-react";
import { AdminAnalyticsDashboardClient } from "@/components/admin/AdminAnalyticsDashboardClient";
import { formatThaiDateTime } from "@/lib/admin-analytics";
import { fetchAdminDashboardData } from "@/lib/admin-dashboard-queries";
import { assessBloodPressure } from "@/lib/blood-pressure";

export const dynamic = "force-dynamic";

const SOURCE_LABELS: Record<string, string> = {
  web: "WEB",
  line_chat: "LINE CHAT",
  liff: "LIFF",
};

interface AdminOverviewPageProps {
  searchParams: Promise<{
    range?: string;
    from?: string;
    to?: string;
    group?: string;
  }>;
}

export default async function AdminOverviewPage({
  searchParams,
}: AdminOverviewPageProps) {
  const params = await searchParams;
  const { analytics, recentLogs, dbError } = await fetchAdminDashboardData(params);
  const { realtime, filtered, range } = analytics;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-slate-900">
            ภาพรวมระบบ (System Overview)
          </h1>
          <p className="text-sm text-slate-500">
            แดชบอร์ดเฝ้าระวังสุขภาพประจำวัน แนวโน้มความดันโลหิต ประสิทธิภาพการรับมือ SOS และสถิติย้อนหลังหลายปี
          </p>
        </div>

        {realtime.activeSosCount > 0 && (
          <Link
            href="/admin/sos"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold shadow-sm"
          >
            <BellRing className="w-4 h-4 animate-pulse" />
            {realtime.pendingSosCount > 0
              ? `SOS รอรับด่วน ${realtime.pendingSosCount} เคส (กำลังดำเนินการทั้งหมด ${realtime.activeSosCount})`
              : `มีเหตุฉุกเฉิน SOS กำลังช่วยเหลือ ${realtime.activeSosCount} รายการ`}
            <ArrowRight className="w-4 h-4" />
          </Link>
        )}
      </div>

      {/* Explicit DB Error Banner — never silently hide outage as "0 SOS" */}
      {dbError && (
        <div
          role="alert"
          className="rounded-2xl bg-red-50 border border-red-200 p-4 flex items-start gap-3 text-sm text-red-900"
        >
          <DatabaseZap className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">
              ไม่สามารถโหลดข้อมูลจริงจากฐานข้อมูล MySQL ได้
            </div>
            <div className="text-xs text-red-700 mt-0.5">
              ตัวเลขด้านล่างอาจไม่เป็นปัจจุบัน กรุณาตรวจสอบการเชื่อมต่อฐานข้อมูล MySQL / TiDB — รายละเอียด: {dbError}
            </div>
          </div>
        </div>
      )}

      {/* Real-time KPI Grid (Always Current State) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>ผู้สูงอายุทั้งหมด</span>
            <Users className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-display font-bold text-2xl text-slate-900 tabular-nums">
            {realtime.elderlyCount}
          </div>
          <div className="text-[11px]">
            {realtime.careCoverage.unlinkedSeniors.length > 0 ? (
              <span className="text-amber-700 font-semibold">
                ยังไม่มีผู้ดูแล {realtime.careCoverage.unlinkedSeniors.length} ท่าน
              </span>
            ) : (
              <span className="text-slate-400">ผูกผู้ดูแลครบทุกท่าน</span>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>ลูกหลาน / ผู้ดูแล</span>
            <Users className="w-4 h-4 text-sky-600" />
          </div>
          <div className="font-display font-bold text-2xl text-slate-900 tabular-nums">
            {realtime.caregiverCount}
          </div>
          <div className="text-[11px] text-slate-400">
            ผูกคู่แล้ว {realtime.totalLinks} คู่ ({realtime.careCoverage.percent}%)
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>เช็กอินวันนี้ (สบายดี)</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-display font-bold text-2xl text-emerald-700 tabular-nums">
            {realtime.todayGoodCount}
            <span className="text-sm font-medium text-slate-400 ml-1">
              / {realtime.elderlyCount}
            </span>
          </div>
          <div className="text-[11px] text-slate-400">
            ยังไม่เช็กอิน {realtime.todayMissingCount} ท่าน (วันนี้)
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>แจ้งไม่สบายวันนี้</span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="font-display font-bold text-2xl text-amber-600 tabular-nums">
            {realtime.todayUnwellCount}
          </div>
          <div className="text-[11px]">
            {filtered.abnormalBpCount > 0 ? (
              <span className="text-rose-600 font-semibold">
                ความดันเกินเกณฑ์ {filtered.abnormalBpCount} ครั้งในช่วงนี้
              </span>
            ) : (
              <span className="text-slate-400">ต้องเฝ้าสังเกตอาการ</span>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1 col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>SOS รอช่วยเหลือ</span>
            <BellRing className="w-4 h-4 text-red-600" />
          </div>
          <div
            className={`font-display font-bold text-2xl tabular-nums ${
              realtime.activeSosCount > 0 ? "text-red-600" : "text-slate-900"
            }`}
          >
            {realtime.activeSosCount}
          </div>
          <div className="text-[11px] flex items-center justify-between gap-1">
            <span className="text-slate-500">
              รอรับ <strong className="text-red-600">{realtime.pendingSosCount}</strong> •
              ช่วยอยู่ <strong className="text-amber-700">{realtime.acknowledgedSosCount}</strong>
            </span>
            <Link href="/admin/sos" className="text-indigo-600 hover:underline shrink-0">
              ดู →
            </Link>
          </div>
        </div>
      </div>

      {/* Multi-Year Time-Range Filter + 4-Panel Operational Analytics Dashboard */}
      <AdminAnalyticsDashboardClient analytics={analytics} />

      {/* Daily Senior Status (Live) + Filtered Recent Health Logs */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display font-bold text-base text-slate-900">
                สถานะเช็กอินผู้สูงอายุวันนี้
              </h2>
              <p className="text-[11px] text-slate-400">
                สถานะปัจจุบัน • เรียงตามความเร่งด่วน (SOS / ไม่สบาย / ไร้ผู้ดูแล)
              </p>
            </div>
            <Link
              href="/admin/users"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
            >
              <Link2 className="w-3.5 h-3.5" />
              จัดการผู้ใช้
            </Link>
          </div>

          {realtime.seniorStatuses.length === 0 ? (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-5 text-center text-xs text-slate-500">
              ยังไม่มีบัญชีบทบาท <strong>ผู้สูงอายุ</strong> ในระบบ (สามารถเปลี่ยนบทบาทผู้ใช้ได้ที่เมนูจัดการผู้ใช้ หรือให้ผู้ใช้ตั้งค่าในหน้าโปรไฟล์)
            </div>
          ) : (
            <div className="space-y-2.5">
              {realtime.seniorStatuses.map((senior) => {
                const bpAbnormal =
                  senior.latestBp && senior.latestBp.assessment !== "normal";
                return (
                  <div
                    key={senior.id}
                    className={`rounded-xl border p-3.5 space-y-2 ${
                      senior.openSosStatus === "pending"
                        ? "border-red-200 bg-red-50/40"
                        : senior.caregiverCount === 0
                        ? "border-amber-200 bg-amber-50/30"
                        : "border-slate-200"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-slate-900 truncate">
                          {senior.displayName}
                        </div>
                        <div className="text-xs text-slate-500">
                          รหัสครอบครัว:{" "}
                          <span className="font-mono font-semibold text-slate-700">
                            {senior.familyCode || "-"}
                          </span>
                          {senior.phone ? ` • ${senior.phone}` : ""}
                        </div>
                      </div>

                      {senior.todayStatus === "good" ? (
                        <span className="shrink-0 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
                          สบายดี
                        </span>
                      ) : senior.todayStatus === "unwell" ? (
                        <span className="shrink-0 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
                          ไม่ค่อยสบาย
                        </span>
                      ) : (
                        <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-600 whitespace-nowrap">
                          <Clock className="w-3 h-3" />
                          ยังไม่เช็กอิน
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      {senior.openSosStatus === "pending" && (
                        <Link
                          href="/admin/sos"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-600 text-white font-semibold"
                        >
                          <BellRing className="w-3 h-3" />
                          SOS รอรับด่วน
                        </Link>
                      )}
                      {senior.openSosStatus === "acknowledged" && (
                        <Link
                          href="/admin/sos"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-semibold"
                        >
                          <BellRing className="w-3 h-3" />
                          SOS กำลังช่วยเหลือ
                        </Link>
                      )}
                      {senior.caregiverCount === 0 && (
                        <Link
                          href="/admin/users"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 font-semibold"
                        >
                          <UserX className="w-3 h-3" />
                          ยังไม่มีผู้ดูแล
                        </Link>
                      )}
                      {senior.latestBp && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono font-semibold ${
                            bpAbnormal
                              ? "bg-rose-100 text-rose-800 border border-rose-200"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          <HeartPulse className="w-3 h-3" />
                          {senior.latestBp.systolic}/{senior.latestBp.diastolic} mmHg
                        </span>
                      )}
                      {senior.lastCheckInLabel && (
                        <span className="text-slate-400 ml-auto">
                          ล่าสุด {senior.lastCheckInLabel}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Filtered Health Log Feed */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                <Activity className="w-4 h-4 text-indigo-600" />
                ประวัติการรายงานสุขภาพ (Web &amp; LINE OA)
              </h2>
              <p className="text-[11px] text-slate-400">
                กรองตามช่วงเวลา: {range.label}
              </p>
            </div>
            <span className="text-xs text-slate-400 tabular-nums">
              แสดง {recentLogs.length} จาก {filtered.totalLogsInRange} รายการ
            </span>
          </div>

          {recentLogs.length === 0 ? (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-8 text-center text-xs text-slate-500">
              ไม่พบประวัติการรายงานสุขภาพในช่วงเวลาที่เลือก
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 pr-3 font-semibold whitespace-nowrap">เวลา</th>
                    <th className="py-2.5 px-3 font-semibold whitespace-nowrap">ผู้สูงอายุ</th>
                    <th className="py-2.5 px-3 font-semibold whitespace-nowrap">สถานะ</th>
                    <th className="py-2.5 px-3 font-semibold">อาการ / ความดัน</th>
                    <th className="py-2.5 px-3 font-semibold whitespace-nowrap">ช่องทาง</th>
                    <th className="py-2.5 pl-3 font-semibold whitespace-nowrap">แจ้ง LINE</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentLogs.map((log) => {
                    const hasBp =
                      typeof log.systolic === "number" &&
                      typeof log.diastolic === "number" &&
                      log.systolic > 0 &&
                      log.diastolic > 0;
                    const bpEval = hasBp
                      ? assessBloodPressure(Number(log.systolic), Number(log.diastolic))
                      : null;
                    const textParts = [log.symptoms, log.note].filter(Boolean).join(" • ");

                    return (
                      <tr key={log.id} className="hover:bg-slate-50">
                        <td className="py-2.5 pr-3 whitespace-nowrap text-slate-500 font-mono">
                          {formatThaiDateTime(log.created_at)}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                          {log.elderly_name || `#${log.elderly_id}`}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-full font-semibold ${
                              log.status === "good"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-800"
                            }`}
                          >
                            {log.status === "good" ? "สบายดี" : "ไม่สบาย"}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 max-w-[240px]">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {hasBp && bpEval && (
                              <span
                                title={bpEval.label}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono font-semibold whitespace-nowrap ${
                                  bpEval.assessment === "high"
                                    ? "bg-rose-100 text-rose-800 border border-rose-200"
                                    : bpEval.assessment === "low"
                                    ? "bg-amber-100 text-amber-900 border border-amber-200"
                                    : "bg-slate-100 text-slate-700"
                                }`}
                              >
                                {log.systolic}/{log.diastolic} mmHg
                              </span>
                            )}
                            {textParts ? (
                              <span className="truncate max-w-[180px]" title={textParts}>
                                {textParts}
                              </span>
                            ) : !hasBp ? (
                              <span className="text-slate-400">-</span>
                            ) : null}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-500 whitespace-nowrap">
                          {SOURCE_LABELS[log.source] ?? log.source.toUpperCase()}
                        </td>
                        <td className="py-2.5 pl-3 whitespace-nowrap">
                          {log.line_notified ? (
                            <span className="text-emerald-600 font-semibold">ส่งแล้ว</span>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
