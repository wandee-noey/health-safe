import { redirect } from "next/navigation";
import type { RowDataPacket } from "mysql2/promise";
import { ElderlyConsoleClient } from "@/components/ElderlyConsoleClient";
import { getPool } from "@/lib/db";
import { getFallbackStore } from "@/lib/fallback-store";
import { getCurrentUser } from "@/lib/session";
import type { HealthLogRecord, SosAlertRecord } from "@/lib/types";

export default async function ElderlyPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "elderly") {
    redirect("/forbidden?required=elderly&attempted=/elderly");
  }

  let caregivers: {
    id: number;
    display_name: string;
    phone: string | null;
    relationship: string;
  }[] = [];
  let initialLogs: HealthLogRecord[] = [];
  let initialSos: SosAlertRecord[] = [];

  try {
    const pool = await getPool();

    const [caregiverRows] = await pool.execute<RowDataPacket[]>(
      `SELECT u.id, u.display_name, u.phone, cl.relationship
       FROM caregiver_links cl
       INNER JOIN users u ON u.id = cl.caregiver_id
       WHERE cl.elderly_id = ? AND u.is_active = 1`,
      [user.id]
    );

    const [logRows] = await pool.execute<RowDataPacket[]>(
      `SELECT id, elderly_id, status, symptoms, systolic, diastolic, note, source, line_notified, created_at
       FROM health_logs
       WHERE elderly_id = ?
       ORDER BY created_at DESC
       LIMIT 10`,
      [user.id]
    );

    const [sosRows] = await pool.execute<RowDataPacket[]>(
      `SELECT sa.*, ack.display_name AS acknowledged_by_name
       FROM sos_alerts sa
       LEFT JOIN users ack ON ack.id = sa.acknowledged_by
       WHERE sa.elderly_id = ?
       ORDER BY sa.created_at DESC
       LIMIT 6`,
      [user.id]
    );

    caregivers = caregiverRows as typeof caregivers;
    initialLogs = logRows as HealthLogRecord[];
    initialSos = sosRows as SosAlertRecord[];
  } catch {
    const store = getFallbackStore();
    caregivers = store.links
      .filter((lk) => lk.elderly_id === user.id)
      .map((lk) => {
        const cg = store.users.find((u) => u.id === lk.caregiver_id);
        return {
          id: cg?.id || lk.caregiver_id,
          display_name: cg?.display_name || "ผู้ดูแล",
          phone: cg?.phone || null,
          relationship: lk.relationship,
        };
      });
    initialLogs = store.logs
      .filter((l) => l.elderly_id === user.id)
      .slice()
      .reverse();
    initialSos = store.sos
      .filter((s) => s.elderly_id === user.id)
      .map((s) => ({
        ...s,
        acknowledged_by_name:
          store.users.find((u) => u.id === s.acknowledged_by)?.display_name ||
          null,
      }))
      .reverse();
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <ElderlyConsoleClient
        user={user}
        caregivers={caregivers}
        initialLogs={initialLogs}
        initialSos={initialSos}
      />
    </div>
  );
}
