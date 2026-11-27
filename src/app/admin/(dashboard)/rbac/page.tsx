import { redirect } from "next/navigation";
import type { RowDataPacket } from "mysql2/promise";
import { AdminStaffRbacClient } from "@/components/admin/AdminStaffRbacClient";
import { getPool } from "@/lib/db";
import { RBAC_MATRIX } from "@/lib/rbac";
import { getCurrentAdmin } from "@/lib/session";
import type { UserRecord } from "@/lib/types";

export default async function AdminRbacPage() {
  const currentAdmin = await getCurrentAdmin();
  if (!currentAdmin) {
    redirect("/admin/login");
  }

  let admins: UserRecord[] = [];
  try {
    const pool = await getPool();
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT id, line_user_id, username, display_name, phone, role, is_active, created_at, updated_at
       FROM users
       WHERE role = 'admin'
       ORDER BY id ASC`
    );
    admins = rows as UserRecord[];
  } catch {
    admins = [currentAdmin];
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display font-bold text-2xl text-slate-900">
          ตารางสิทธิ์ระบบ (RBAC Matrix) & บัญชีผู้ดูแลระบบหลังบ้าน
        </h1>
        <p className="text-sm text-slate-500">
          โครงสร้างการแบ่งแยกสิทธิ์ 4 บทบาท (Guest / Elderly / Caregiver / Admin) และการจัดการบัญชีเจ้าหน้าที่หลังบ้าน
        </p>
      </div>

      <AdminStaffRbacClient
        currentAdminId={currentAdmin.id}
        admins={admins}
        matrix={RBAC_MATRIX}
      />
    </div>
  );
}
