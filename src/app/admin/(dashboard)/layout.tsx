import { redirect } from "next/navigation";
import type { RowDataPacket } from "mysql2/promise";
import { AdminSidebarShell } from "@/components/admin/AdminSidebarShell";
import { checkDbHealth, getPool } from "@/lib/db";
import { getLineConfigStatus } from "@/lib/env";
import { getCurrentAdmin } from "@/lib/session";

export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    redirect("/admin/login");
  }

  const dbHealth = await checkDbHealth();
  const lineStatus = getLineConfigStatus();

  let activeSosCount = 0;
  try {
    const pool = await getPool();
    const [rows] = await pool.execute<RowDataPacket[]>(
      "SELECT COUNT(*) AS cnt FROM sos_alerts WHERE status != 'resolved'"
    );
    activeSosCount = Number(rows[0]?.cnt || 0);
  } catch {
    activeSosCount = 0;
  }

  return (
    <AdminSidebarShell
      admin={{
        id: admin.id,
        displayName: admin.display_name,
        username: admin.username || "admin",
      }}
      activeSosCount={activeSosCount}
      dbConnected={dbHealth.connected}
      lineReady={lineStatus.loginReady && lineStatus.messagingPushReady}
    >
      {children}
    </AdminSidebarShell>
  );
}
