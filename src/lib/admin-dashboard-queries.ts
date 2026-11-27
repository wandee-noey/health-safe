import type { RowDataPacket } from "mysql2/promise";
import {
  addDaysToDateKey,
  buildBpSeries,
  diffDaysInclusive,
  extractTopSymptoms,
  fillTrendBuckets,
  formatThaiDateTime,
  parseAdminTimeRange,
  resolveEffectiveGranularity,
  sortSeniorsByRisk,
  sqlDateFormatForGranularity,
  toBangkokDateKey,
  toDateSafe,
  type AdminDashboardAnalytics,
  type ChannelBreakdownItem,
  type RawBpRow,
  type SeniorOperationalStatus,
} from "./admin-analytics";
import { assessBloodPressure } from "./blood-pressure";
import { getPool } from "./db";
import type { HealthLogRecord, UserRecord } from "./types";

export interface AdminDashboardResult {
  analytics: AdminDashboardAnalytics;
  recentLogs: HealthLogRecord[];
  dbError: string | null;
}

export async function fetchAdminDashboardData(searchParams: {
  range?: string;
  from?: string;
  to?: string;
  group?: string;
}): Promise<AdminDashboardResult> {
  const now = new Date();
  const todayDateKey = toBangkokDateKey(now);
  const todayStartSql = `${todayDateKey} 00:00:00`;
  const tomorrowStartSql = `${addDaysToDateKey(todayDateKey, 1)} 00:00:00`;

  const parsedRange = parseAdminTimeRange({
    range: searchParams.range,
    from: searchParams.from,
    to: searchParams.to,
    group: searchParams.group,
    now,
  });

  const emptyResult = (dbError: string | null): AdminDashboardResult => {
    const startKey = parsedRange.startDateKey ?? addDaysToDateKey(todayDateKey, -29);
    const gran = resolveEffectiveGranularity(
      parsedRange.spanDays,
      parsedRange.requestedGroup
    );
    return {
      dbError,
      recentLogs: [],
      analytics: {
        todayDateKey,
        range: {
          preset: parsedRange.preset,
          requestedGroup: parsedRange.requestedGroup,
          granularity: gran.granularity,
          allowedGranularities: gran.allowed,
          startDateKey: startKey,
          endDateKey: parsedRange.endDateKey,
          spanDays: parsedRange.spanDays,
          label: parsedRange.label,
          granularityLabel: gran.granularityLabel,
        },
        realtime: {
          elderlyCount: 0,
          caregiverCount: 0,
          totalLinks: 0,
          todayGoodCount: 0,
          todayUnwellCount: 0,
          todayMissingCount: 0,
          activeSosCount: 0,
          pendingSosCount: 0,
          acknowledgedSosCount: 0,
          oldestPendingMinutes: null,
          careCoverage: {
            linkedElderlyCount: 0,
            totalElderlyCount: 0,
            percent: 0,
            unlinkedSeniors: [],
          },
          seniorStatuses: [],
        },
        filtered: {
          totalLogsInRange: 0,
          goodLogsInRange: 0,
          unwellLogsInRange: 0,
          trendSeries: fillTrendBuckets({
            startDateKey: startKey,
            endDateKey: parsedRange.endDateKey,
            granularity: gran.granularity,
            rows: [],
          }),
          sos: {
            pendingCount: 0,
            acknowledgedCount: 0,
            resolvedCount: 0,
            totalCount: 0,
            avgAckMinutes: null,
            avgResolveMinutes: null,
          },
          lineDelivery: {
            notifiedCount: 0,
            totalEvents: 0,
            percent: 0,
          },
          bpReadings: [],
          bpMode: "readings",
          abnormalBpCount: 0,
          channels: [
            { key: "web", label: "หน้าเว็บ (Web)", count: 0, percent: 0 },
            { key: "line_chat", label: "แชท LINE OA", count: 0, percent: 0 },
            { key: "liff", label: "LINE LIFF", count: 0, percent: 0 },
          ],
          topSymptoms: [],
        },
      },
    };
  };

  try {
    const pool = await getPool();

    // Stage 1: Real-time operational state + overall min/max dates (when range = "all")
    const [
      [userRows],
      [linkRows],
      [todayLogRows],
      [latestLogRows],
      [latestBpRows],
      [openSosRows],
      [boundsRows],
    ] = await Promise.all([
      pool.execute<RowDataPacket[]>(
        `SELECT id, line_user_id, username, display_name, picture_url, phone, role,
                is_onboarded, family_code, blood_type, chronic_note, is_active, created_at, updated_at
         FROM users
         WHERE role IN ('elderly', 'caregiver')
         ORDER BY id ASC`
      ),
      pool.execute<RowDataPacket[]>(
        "SELECT elderly_id, caregiver_id FROM caregiver_links"
      ),
      // Real-time today's logs (Asia/Bangkok midnight -> tomorrow midnight)
      pool.execute<RowDataPacket[]>(
        `SELECT elderly_id, status, created_at
         FROM health_logs
         WHERE created_at >= ? AND created_at < ?
         ORDER BY created_at DESC`,
        [todayStartSql, tomorrowStartSql]
      ),
      // Latest check-in timestamp per elderly (MySQL 8.4 window function)
      pool.execute<RowDataPacket[]>(
        `SELECT elderly_id, created_at
         FROM (
           SELECT elderly_id, created_at,
                  ROW_NUMBER() OVER (PARTITION BY elderly_id ORDER BY created_at DESC, id DESC) AS rn
           FROM health_logs
         ) ranked
         WHERE rn = 1`
      ),
      // Latest BP reading per elderly
      pool.execute<RowDataPacket[]>(
        `SELECT elderly_id, systolic, diastolic, created_at
         FROM (
           SELECT elderly_id, systolic, diastolic, created_at,
                  ROW_NUMBER() OVER (PARTITION BY elderly_id ORDER BY created_at DESC, id DESC) AS rn
           FROM health_logs
           WHERE systolic IS NOT NULL AND diastolic IS NOT NULL AND systolic > 0 AND diastolic > 0
         ) ranked
         WHERE rn = 1`
      ),
      // All currently open SOS alerts (Real-time safety monitor)
      pool.execute<RowDataPacket[]>(
        `SELECT id, elderly_id, status, created_at
         FROM sos_alerts
         WHERE status != 'resolved'
         ORDER BY created_at ASC`
      ),
      // Earliest record date across health_logs & sos_alerts (for range="all")
      pool.execute<RowDataPacket[]>(
        `SELECT
           LEAST(
             COALESCE((SELECT MIN(created_at) FROM health_logs), NOW()),
             COALESCE((SELECT MIN(created_at) FROM sos_alerts), NOW())
           ) AS min_dt`
      ),
    ]);

    // Determine effective start/end date keys and granularity
    let effectiveStartKey = parsedRange.startDateKey;
    let effectiveEndKey = parsedRange.endDateKey;
    if (parsedRange.preset === "all") {
      const minDt = toDateSafe(boundsRows[0]?.min_dt);
      const minKey = minDt ? toBangkokDateKey(minDt) : addDaysToDateKey(todayDateKey, -29);
      effectiveStartKey = minKey <= todayDateKey ? minKey : todayDateKey;
      effectiveEndKey = todayDateKey;
    }
    const startKeyFinal = effectiveStartKey ?? addDaysToDateKey(todayDateKey, -29);
    const spanDaysFinal = diffDaysInclusive(startKeyFinal, effectiveEndKey);
    const granInfo = resolveEffectiveGranularity(
      spanDaysFinal,
      parsedRange.requestedGroup
    );
    const sqlFmt = sqlDateFormatForGranularity(granInfo.granularity);

    // Build reusable WHERE clause for range-filtered SQL queries
    const hasSqlBound = Boolean(parsedRange.startSql && parsedRange.endExclusiveSql);
    const hlWhere = hasSqlBound ? "WHERE hl.created_at >= ? AND hl.created_at < ?" : "";
    const plainWhere = hasSqlBound ? "WHERE created_at >= ? AND created_at < ?" : "";
    const boundArgs = hasSqlBound
      ? [parsedRange.startSql!, parsedRange.endExclusiveSql!]
      : [];

    // Stage 2: Filtered Historical SQL Aggregations (NO LIMIT 500 truncation!)
    const [
      [trendRows],
      [sosTrendRows],
      [channelRows],
      [symptomRows],
      [bpRows],
      [sosAggRows],
      [recentLogRows],
    ] = await Promise.all([
      pool.execute<RowDataPacket[]>(
        `SELECT DATE_FORMAT(created_at, ?) AS bucket_key,
                SUM(CASE WHEN status = 'good' THEN 1 ELSE 0 END) AS good_cnt,
                SUM(CASE WHEN status = 'unwell' THEN 1 ELSE 0 END) AS unwell_cnt
         FROM health_logs
         ${plainWhere}
         GROUP BY bucket_key
         ORDER BY bucket_key ASC`,
        [sqlFmt, ...boundArgs]
      ),
      pool.execute<RowDataPacket[]>(
        `SELECT DATE_FORMAT(created_at, ?) AS bucket_key,
                COUNT(*) AS sos_cnt
         FROM sos_alerts
         ${plainWhere}
         GROUP BY bucket_key
         ORDER BY bucket_key ASC`,
        [sqlFmt, ...boundArgs]
      ),
      pool.execute<RowDataPacket[]>(
        `SELECT source,
                COUNT(*) AS cnt,
                SUM(CASE WHEN line_notified = 1 THEN 1 ELSE 0 END) AS notified_cnt
         FROM health_logs
         ${plainWhere}
         GROUP BY source`,
        boundArgs
      ),
      pool.execute<RowDataPacket[]>(
        `SELECT symptoms
         FROM health_logs
         ${
           hasSqlBound
             ? "WHERE created_at >= ? AND created_at < ? AND symptoms IS NOT NULL AND symptoms != ''"
             : "WHERE symptoms IS NOT NULL AND symptoms != ''"
         }`,
        boundArgs
      ),
      pool.execute<RowDataPacket[]>(
        `SELECT hl.id, hl.elderly_id, u.display_name AS elderly_name,
                hl.systolic, hl.diastolic, hl.source, hl.created_at
         FROM health_logs hl
         INNER JOIN users u ON u.id = hl.elderly_id
         ${
           hasSqlBound
             ? "WHERE hl.created_at >= ? AND hl.created_at < ? AND hl.systolic IS NOT NULL AND hl.diastolic IS NOT NULL AND hl.systolic > 0 AND hl.diastolic > 0"
             : "WHERE hl.systolic IS NOT NULL AND hl.diastolic IS NOT NULL AND hl.systolic > 0 AND hl.diastolic > 0"
         }
         ORDER BY hl.created_at ASC`,
        boundArgs
      ),
      pool.execute<RowDataPacket[]>(
        `SELECT status,
                COUNT(*) AS cnt,
                SUM(CASE WHEN line_notified = 1 THEN 1 ELSE 0 END) AS notified_cnt,
                AVG(CASE WHEN acknowledged_at IS NOT NULL AND acknowledged_at >= created_at
                         THEN TIMESTAMPDIFF(SECOND, created_at, acknowledged_at) / 60.0 END) AS avg_ack_min,
                SUM(CASE WHEN acknowledged_at IS NOT NULL AND acknowledged_at >= created_at THEN 1 ELSE 0 END) AS ack_samples,
                AVG(CASE WHEN resolved_at IS NOT NULL AND resolved_at >= created_at
                         THEN TIMESTAMPDIFF(SECOND, created_at, resolved_at) / 60.0 END) AS avg_res_min,
                SUM(CASE WHEN resolved_at IS NOT NULL AND resolved_at >= created_at THEN 1 ELSE 0 END) AS res_samples
         FROM sos_alerts
         ${plainWhere}
         GROUP BY status`,
        boundArgs
      ),
      pool.execute<RowDataPacket[]>(
        `SELECT hl.id, hl.elderly_id, u.display_name AS elderly_name, u.phone AS elderly_phone,
                hl.status, hl.symptoms, hl.systolic, hl.diastolic, hl.note, hl.source, hl.line_notified, hl.created_at
         FROM health_logs hl
         INNER JOIN users u ON u.id = hl.elderly_id
         ${hlWhere}
         ORDER BY hl.created_at DESC
         LIMIT 25`,
        boundArgs
      ),
    ]);

    // --- Assemble Real-time State ---
    const users = userRows as UserRecord[];
    const elderlyUsers = users.filter((u) => u.role === "elderly" && u.is_active === 1);
    const caregiverUsers = users.filter((u) => u.role === "caregiver" && u.is_active === 1);

    const caregiverCountByElderly = new Map<number, number>();
    for (const lk of linkRows) {
      const eid = Number(lk.elderly_id);
      caregiverCountByElderly.set(eid, (caregiverCountByElderly.get(eid) ?? 0) + 1);
    }

    // Latest today status per elderly (first row per elderly since ORDER BY created_at DESC)
    const todayStatusByElderly = new Map<number, "good" | "unwell">();
    for (const row of todayLogRows) {
      const eid = Number(row.elderly_id);
      if (!todayStatusByElderly.has(eid)) {
        todayStatusByElderly.set(eid, row.status === "good" ? "good" : "unwell");
      }
    }

    const latestCheckInByElderly = new Map<number, string>();
    for (const row of latestLogRows) {
      latestCheckInByElderly.set(Number(row.elderly_id), formatThaiDateTime(row.created_at));
    }

    const latestBpByElderly = new Map<
      number,
      { systolic: number; diastolic: number; assessment: "normal" | "high" | "low" }
    >();
    for (const row of latestBpRows) {
      const sys = Number(row.systolic);
      const dia = Number(row.diastolic);
      latestBpByElderly.set(Number(row.elderly_id), {
        systolic: sys,
        diastolic: dia,
        assessment: assessBloodPressure(sys, dia).assessment,
      });
    }

    // Real-time open SOS counts & oldest pending wait
    let rtPendingSos = 0;
    let rtAckSos = 0;
    let oldestPendingMinutes: number | null = null;
    const openSosByElderly = new Map<number, "pending" | "acknowledged">();

    for (const row of openSosRows) {
      const eid = Number(row.elderly_id);
      if (row.status === "pending") {
        rtPendingSos += 1;
        openSosByElderly.set(eid, "pending");
        const created = toDateSafe(row.created_at);
        if (created) {
          const wait = Math.max(0, (now.getTime() - created.getTime()) / 60000);
          if (oldestPendingMinutes === null || wait > oldestPendingMinutes) {
            oldestPendingMinutes = wait;
          }
        }
      } else if (row.status === "acknowledged") {
        rtAckSos += 1;
        if (openSosByElderly.get(eid) !== "pending") {
          openSosByElderly.set(eid, "acknowledged");
        }
      }
    }

    let todayGoodCount = 0;
    let todayUnwellCount = 0;
    let todayMissingCount = 0;

    const rawSeniorStatuses: SeniorOperationalStatus[] = elderlyUsers.map((senior) => {
      const todayStatus = todayStatusByElderly.get(senior.id) ?? "missing";
      if (todayStatus === "good") todayGoodCount += 1;
      else if (todayStatus === "unwell") todayUnwellCount += 1;
      else todayMissingCount += 1;

      return {
        id: senior.id,
        displayName: senior.display_name,
        familyCode: senior.family_code,
        phone: senior.phone,
        chronicNote: senior.chronic_note,
        caregiverCount: caregiverCountByElderly.get(senior.id) ?? 0,
        todayStatus,
        lastCheckInLabel: latestCheckInByElderly.get(senior.id) ?? null,
        latestBp: latestBpByElderly.get(senior.id) ?? null,
        openSosStatus: openSosByElderly.get(senior.id) ?? null,
      };
    });

    const seniorStatuses = sortSeniorsByRisk(rawSeniorStatuses);
    const unlinkedSeniors = seniorStatuses
      .filter((s) => s.caregiverCount === 0)
      .map((s) => ({
        id: s.id,
        displayName: s.displayName,
        familyCode: s.familyCode,
      }));
    const linkedElderlyCount = elderlyUsers.length - unlinkedSeniors.length;
    const coveragePercent =
      elderlyUsers.length > 0
        ? Math.round((linkedElderlyCount / elderlyUsers.length) * 100)
        : 0;

    // --- Assemble Filtered Historical Analytics ---
    const trendSeries = fillTrendBuckets({
      startDateKey: startKeyFinal,
      endDateKey: effectiveEndKey,
      granularity: granInfo.granularity,
      rows: trendRows.map((r) => ({
        bucketKey: String(r.bucket_key),
        good: Number(r.good_cnt || 0),
        unwell: Number(r.unwell_cnt || 0),
      })),
      sosRows: sosTrendRows.map((r) => ({
        bucketKey: String(r.bucket_key),
        sos: Number(r.sos_cnt || 0),
      })),
    });

    const goodLogsInRange = trendSeries.reduce((s, p) => s + p.good, 0);
    const unwellLogsInRange = trendSeries.reduce((s, p) => s + p.unwell, 0);
    const totalLogsInRange = goodLogsInRange + unwellLogsInRange;

    // Channels & Health Log LINE delivery
    const channelCounts: Record<"web" | "line_chat" | "liff", number> = {
      web: 0,
      line_chat: 0,
      liff: 0,
    };
    let healthLogNotified = 0;
    let healthLogTotalForDelivery = 0;
    for (const r of channelRows) {
      const cnt = Number(r.cnt || 0);
      healthLogTotalForDelivery += cnt;
      healthLogNotified += Number(r.notified_cnt || 0);
      const src = String(r.source || "");
      if (src === "web" || src === "line_chat" || src === "liff") {
        channelCounts[src] += cnt;
      }
    }
    const channelSum = channelCounts.web + channelCounts.line_chat + channelCounts.liff;
    const channels: ChannelBreakdownItem[] = (
      [
        { key: "web", label: "หน้าเว็บ (Web)" },
        { key: "line_chat", label: "แชท LINE OA" },
        { key: "liff", label: "LINE LIFF" },
      ] as const
    ).map((c) => ({
      key: c.key,
      label: c.label,
      count: channelCounts[c.key],
      percent: channelSum > 0 ? Math.round((channelCounts[c.key] / channelSum) * 100) : 0,
    }));

    // SOS SLA in selected range
    let fPending = 0;
    let fAck = 0;
    let fRes = 0;
    let sosNotified = 0;
    let ackWeightedSum = 0;
    let ackSamplesTotal = 0;
    let resWeightedSum = 0;
    let resSamplesTotal = 0;

    for (const r of sosAggRows) {
      const cnt = Number(r.cnt || 0);
      sosNotified += Number(r.notified_cnt || 0);
      if (r.status === "pending") fPending += cnt;
      else if (r.status === "acknowledged") fAck += cnt;
      else if (r.status === "resolved") fRes += cnt;

      const ackSamples = Number(r.ack_samples || 0);
      if (ackSamples > 0 && r.avg_ack_min !== null) {
        ackWeightedSum += Number(r.avg_ack_min) * ackSamples;
        ackSamplesTotal += ackSamples;
      }
      const resSamples = Number(r.res_samples || 0);
      if (resSamples > 0 && r.avg_res_min !== null) {
        resWeightedSum += Number(r.avg_res_min) * resSamples;
        resSamplesTotal += resSamples;
      }
    }
    const fSosTotal = fPending + fAck + fRes;
    const avgAckMinutes =
      ackSamplesTotal > 0 ? ackWeightedSum / ackSamplesTotal : null;
    const avgResolveMinutes =
      resSamplesTotal > 0 ? resWeightedSum / resSamplesTotal : null;

    // Combined LINE delivery rate in range
    const totalEvents = healthLogTotalForDelivery + fSosTotal;
    const notifiedCount = healthLogNotified + sosNotified;
    const lineDeliveryPercent =
      totalEvents > 0 ? Math.round((notifiedCount / totalEvents) * 100) : 0;

    // BP series (auto-rolls up to monthly/yearly AVG when > 45 points)
    const bpData = buildBpSeries(
      bpRows.map((r) => ({
        id: Number(r.id),
        elderly_id: Number(r.elderly_id),
        elderly_name: String(r.elderly_name || ""),
        systolic: Number(r.systolic),
        diastolic: Number(r.diastolic),
        source: String(r.source || "web"),
        created_at: r.created_at,
      })) as RawBpRow[],
      granInfo.granularity
    );

    // Top symptoms
    const topSymptoms = extractTopSymptoms(
      symptomRows.map((r) => String(r.symptoms || ""))
    );

    return {
      dbError: null,
      recentLogs: recentLogRows as HealthLogRecord[],
      analytics: {
        todayDateKey,
        range: {
          preset: parsedRange.preset,
          requestedGroup: parsedRange.requestedGroup,
          granularity: granInfo.granularity,
          allowedGranularities: granInfo.allowed,
          startDateKey: startKeyFinal,
          endDateKey: effectiveEndKey,
          spanDays: spanDaysFinal,
          label: parsedRange.label,
          granularityLabel: granInfo.granularityLabel,
        },
        realtime: {
          elderlyCount: elderlyUsers.length,
          caregiverCount: caregiverUsers.length,
          totalLinks: linkRows.length,
          todayGoodCount,
          todayUnwellCount,
          todayMissingCount,
          activeSosCount: rtPendingSos + rtAckSos,
          pendingSosCount: rtPendingSos,
          acknowledgedSosCount: rtAckSos,
          oldestPendingMinutes,
          careCoverage: {
            linkedElderlyCount,
            totalElderlyCount: elderlyUsers.length,
            percent: coveragePercent,
            unlinkedSeniors,
          },
          seniorStatuses,
        },
        filtered: {
          totalLogsInRange,
          goodLogsInRange,
          unwellLogsInRange,
          trendSeries,
          sos: {
            pendingCount: fPending,
            acknowledgedCount: fAck,
            resolvedCount: fRes,
            totalCount: fSosTotal,
            avgAckMinutes,
            avgResolveMinutes,
          },
          lineDelivery: {
            notifiedCount,
            totalEvents,
            percent: lineDeliveryPercent,
          },
          bpReadings: bpData.bpReadings,
          bpMode: bpData.bpMode,
          abnormalBpCount: bpData.abnormalBpCount,
          channels,
          topSymptoms,
        },
      },
    };
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : "ไม่สามารถเชื่อมต่อฐานข้อมูล MySQL ได้ในขณะนี้";
    return emptyResult(msg);
  }
}
