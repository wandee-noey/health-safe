import { Navbar } from "@/components/Navbar";
import { getCurrentUser } from "@/lib/session";

export default async function UserSiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  return (
    <div className="min-h-screen flex flex-col bg-[#f5f9f7] text-[#11241d] overflow-x-clip">
      <Navbar user={user} />
      <main className="flex-1 pb-14 sm:pb-16">{children}</main>
      <footer className="border-t border-[#d8e4df] bg-white py-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs text-[#4e655d] text-center sm:text-left">
          <div>
            <span className="font-display font-bold text-[#11241d]">Health Safe</span>{" "}
            — ระบบรายงานสุขภาพประจำวันและขอความช่วยเหลือฉุกเฉินสำหรับผู้สูงอายุ
          </div>
          <a
            href="https://line.me/R/ti/p/@160gslde"
            target="_blank"
            rel="noreferrer"
            className="text-emerald-700 hover:text-emerald-800 font-semibold"
          >
            LINE Official Account: @160gslde (Healthy Self)
          </a>
        </div>
      </footer>
    </div>
  );
}
