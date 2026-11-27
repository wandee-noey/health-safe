import type { RowDataPacket } from "mysql2/promise";
import { AdminUsersManagerClient } from "@/components/admin/AdminUsersManagerClient";
import { getPool } from "@/lib/db";
import type { CaregiverLinkRecord, UserRecord } from "@/lib/types";

export default async function AdminUsersPage() {
  let users: UserRecord[] = [];
  let links: CaregiverLinkRecord[] = [];

  try {
    const pool = await getPool();
    const [userRows] = await pool.execute<RowDataPacket[]>(
      `SELECT id, line_user_id, username, display_name, picture_url, phone, role,
              is_onboarded, family_code, blood_type, chronic_note, is_active, created_at, updated_at
       FROM users
       WHERE role IN ('elderly', 'caregiver')
       ORDER BY FIELD(role, 'elderly', 'caregiver'), id ASC`
    );

    const [linkRows] = await pool.execute<RowDataPacket[]>(
      `SELECT cl.id, cl.elderly_id, cl.caregiver_id, cl.relationship, cl.created_at,
              e.display_name AS elderly_name, e.phone AS elderly_phone, e.family_code AS elderly_family_code,
              e.chronic_note AS elderly_chronic_note, e.blood_type AS elderly_blood_type,
              c.display_name AS caregiver_name, c.phone AS caregiver_phone, c.line_user_id AS caregiver_line_user_id
       FROM caregiver_links cl
       INNER JOIN users e ON e.id = cl.elderly_id
       INNER JOIN users c ON c.id = cl.caregiver_id
       ORDER BY cl.created_at DESC`
    );

    users = userRows as UserRecord[];
    links = linkRows as CaregiverLinkRecord[];
  } catch {
    users = [];
    links = [];
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display font-bold text-2xl text-slate-900">
          จัดการบัญชีผู้ใช้ & ผูกคู่ครอบครัว
        </h1>
        <p className="text-sm text-slate-500">
          บริหารบัญชีผู้ใช้งาน LINE (ผู้สูงอายุ / ลูกหลานผู้ดูแล) ระงับสิทธิ์ และจัดการการผูกแจ้งเตือน LINE
        </p>
      </div>

      <AdminUsersManagerClient users={users} links={links} />
    </div>
  );
}
