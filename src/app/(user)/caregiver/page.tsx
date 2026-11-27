import { redirect } from "next/navigation";
import type { RowDataPacket } from "mysql2/promise";
import { CaregiverDashboardClient } from "@/components/CaregiverDashboardClient";
import { getPool } from "@/lib/db";
import { getFallbackStore } from "@/lib/fallback-store";
import { getCurrentUser } from "@/lib/session";
import type { HealthLogRecord, SosAlertRecord } from "@/lib/types";

export default async function CaregiverPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "caregiver") {
    redirect("/forbidden?required=caregiver&attempted=/caregiver");
  }

  let seniors: {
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
  }[] = [];
  let logs: HealthLogRecord[] = [];
  let alerts: SosAlertRecord[] = [];

  try {
    const pool = await getPool();

    const [linkedElderly] = await pool.execute<RowDataPacket[]>(
      `SELECT cl.id AS link_id, cl.relationship,
              u.id AS elderly_id, u.display_name, u.picture_url, u.phone, u.family_code, u.blood_type, u.chronic_note,
              (SELECT status FROM health_logs hl WHERE hl.elderly_id = u.id AND DATE(hl.created_at) = CURDATE() ORDER BY hl.created_at DESC LIMIT 1) AS today_status,
              (SELECT symptoms FROM health_logs hl WHERE hl.elderly_id = u.id AND DATE(hl.created_at) = CURDATE() ORDER BY hl.created_at DESC LIMIT 1) AS today_symptoms,
              (SELECT CASE WHEN systolic IS NOT NULL AND diastolic IS NOT NULL THEN CONCAT(systolic, '/', diastolic) ELSE NULL END
               FROM health_logs hl WHERE hl.elderly_id = u.id AND DATE(hl.created_at) = CURDATE() ORDER BY hl.created_at DESC LIMIT 1) AS today_bp,
              (SELECT created_at FROM health_logs hl WHERE hl.elderly_id = u.id ORDER BY hl.created_at DESC LIMIT 1) AS last_checkin_at
       FROM caregiver_links cl
       INNER JOIN users u ON u.id = cl.elderly_id
       WHERE cl.caregiver_id = ? AND u.is_active = 1
       ORDER BY u.display_name ASC`,
      [user.id]
    );

    const [logRows] = await pool.execute<RowDataPacket[]>(
      `SELECT hl.id, hl.elderly_id, u.display_name AS elderly_name, u.phone AS elderly_phone,
              hl.status, hl.symptoms, hl.systolic, hl.diastolic, hl.note, hl.source, hl.line_notified, hl.created_at
       FROM health_logs hl
       INNER JOIN caregiver_links cl ON cl.elderly_id = hl.elderly_id
       INNER JOIN users u ON u.id = hl.elderly_id
       WHERE cl.caregiver_id = ?
       ORDER BY hl.created_at DESC
       LIMIT 25`,
      [user.id]
    );

    const [alertRows] = await pool.execute<RowDataPacket[]>(
      `SELECT sa.*, u.display_name AS elderly_name, u.phone AS elderly_phone,
              ack.display_name AS acknowledged_by_name
       FROM sos_alerts sa
       INNER JOIN caregiver_links cl ON cl.elderly_id = sa.elderly_id
       INNER JOIN users u ON u.id = sa.elderly_id
       LEFT JOIN users ack ON ack.id = sa.acknowledged_by
       WHERE cl.caregiver_id = ?
       ORDER BY FIELD(sa.status, 'pending', 'acknowledged', 'resolved'), sa.created_at DESC
       LIMIT 20`,
      [user.id]
    );

    seniors = linkedElderly as typeof seniors;
    logs = logRows as HealthLogRecord[];
    alerts = alertRows as SosAlertRecord[];
  } catch {
    const store = getFallbackStore();
    const myLinks = store.links.filter((lk) => lk.caregiver_id === user.id);
    const myElderlyIds = new Set(myLinks.map((lk) => lk.elderly_id));

    seniors = myLinks
      .map((lk) => {
        const e = store.users.find((u) => u.id === lk.elderly_id);
        if (!e) return null;
        const eLogs = store.logs.filter((l) => l.elderly_id === e.id);
        const lastLog = eLogs[eLogs.length - 1];
        return {
          link_id: lk.id,
          relationship: lk.relationship,
          elderly_id: e.id,
          display_name: e.display_name,
          picture_url: e.picture_url,
          phone: e.phone,
          family_code: e.family_code,
          blood_type: e.blood_type,
          chronic_note: e.chronic_note,
          today_status: lastLog?.status || null,
          today_symptoms: lastLog?.symptoms || null,
          today_bp:
            lastLog?.systolic && lastLog?.diastolic
              ? `${lastLog.systolic}/${lastLog.diastolic}`
              : null,
          last_checkin_at: lastLog?.created_at || null,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    logs = store.logs
      .filter((l) => myElderlyIds.has(l.elderly_id))
      .map((l) => {
        const e = store.users.find((u) => u.id === l.elderly_id);
        return {
          ...l,
          elderly_name: e?.display_name || "ผู้สูงอายุ",
          elderly_phone: e?.phone || null,
        };
      })
      .reverse();

    alerts = store.sos
      .filter((s) => myElderlyIds.has(s.elderly_id))
      .map((s) => {
        const e = store.users.find((u) => u.id === s.elderly_id);
        const ack = store.users.find((u) => u.id === s.acknowledged_by);
        return {
          ...s,
          elderly_name: e?.display_name || "ผู้สูงอายุ",
          elderly_phone: e?.phone || null,
          acknowledged_by_name: ack?.display_name || null,
        };
      })
      .reverse();
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <CaregiverDashboardClient
        user={user}
        seniors={seniors}
        logs={logs}
        alerts={alerts}
      />
    </div>
  );
}
