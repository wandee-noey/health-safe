import type { RowDataPacket } from "mysql2/promise";
import { AdminSosTableClient } from "@/components/admin/AdminSosTableClient";
import { getPool } from "@/lib/db";
import type { SosAlertRecord } from "@/lib/types";

export default async function AdminSosCenterPage() {
  let alerts: SosAlertRecord[] = [];

  try {
    const pool = await getPool();
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT sa.*, u.display_name AS elderly_name, u.phone AS elderly_phone,
              u.blood_type AS elderly_blood_type, u.chronic_note AS elderly_chronic_note,
              ack.display_name AS acknowledged_by_name
       FROM sos_alerts sa
       INNER JOIN users u ON u.id = sa.elderly_id
       LEFT JOIN users ack ON ack.id = sa.acknowledged_by
       ORDER BY FIELD(sa.status, 'pending', 'acknowledged', 'resolved'), sa.created_at DESC
       LIMIT 50`
    );
    alerts = rows as SosAlertRecord[];
  } catch {
    alerts = [];
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display font-bold text-2xl text-slate-900">
          ศูนย์เฝ้าระวังฉุกเฉิน (SOS Incident Center)
        </h1>
        <p className="text-sm text-slate-500">
          ติดตามสัญญาณขอความช่วยเหลือฉุกเฉินทั้งระบบ ดูพิกัด GPS และช่วยรับเรื่องกรณีผู้ดูแลในครอบครัวยังไม่ตอบสนอง
        </p>
      </div>

      <AdminSosTableClient alerts={alerts} />
    </div>
  );
}
