import { redirect } from "next/navigation";
import { LiffClientEntry } from "@/components/LiffClientEntry";
import { isRealLineUserId } from "@/lib/line";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function LiffEntryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const rawFocus = typeof params.focus === "string" ? params.focus : null;
  const rawLiffState =
    typeof params["liff.state"] === "string" ? params["liff.state"] : "";
  const wantsBpFocus = rawFocus === "bp" || rawLiffState.includes("focus=bp");

  // หากมี LINE Session เดิมอยู่แล้วในคุกกี้ ให้ข้ามหน้าโหลด LIFF ไปยังหน้าหลักตามบทบาททันที
  const user = await getCurrentUser();
  if (user && isRealLineUserId(user.line_user_id)) {
    if (!user.is_onboarded) {
      redirect("/onboarding");
    }
    if (user.role === "caregiver") {
      redirect("/caregiver");
    }
    redirect(wantsBpFocus ? "/elderly?focus=bp" : "/elderly");
  }

  return <LiffClientEntry initialFocus={wantsBpFocus ? "bp" : null} />;
}
