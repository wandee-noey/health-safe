import { redirect } from "next/navigation";
import { AdminLoginFormClient } from "@/components/admin/AdminLoginFormClient";
import { getCurrentAdmin, getCurrentUser } from "@/lib/session";

export default async function AdminLoginPage() {
  const [admin, lineUser] = await Promise.all([
    getCurrentAdmin(),
    getCurrentUser(),
  ]);

  if (admin) {
    redirect("/admin");
  }

  return (
    <div className="min-h-screen bg-[#0b1120] text-slate-100 flex items-center justify-center p-4">
      <AdminLoginFormClient
        activeLineUser={
          lineUser
            ? {
                displayName: lineUser.display_name,
                role: lineUser.role,
              }
            : null
        }
      />
    </div>
  );
}
