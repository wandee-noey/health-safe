import { redirect } from "next/navigation";
import { ProfileSettingsClient } from "@/components/ProfileSettingsClient";
import { getCurrentUser } from "@/lib/session";

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/profile");
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
      <ProfileSettingsClient user={user} />
    </div>
  );
}
