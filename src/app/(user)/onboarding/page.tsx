import { redirect } from "next/navigation";
import { OnboardingFormClient } from "@/components/OnboardingFormClient";
import { getCurrentUser } from "@/lib/session";

export default async function OnboardingPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-8">
      <OnboardingFormClient user={user} />
    </div>
  );
}
