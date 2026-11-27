import type { Metadata } from "next";
import { IBM_Plex_Sans_Thai, JetBrains_Mono, Prompt } from "next/font/google";
import "./globals.css";

const promptFont = Prompt({
  subsets: ["thai", "latin"],
  weight: ["500", "600", "700"],
  variable: "--font-prompt",
});

const plexThaiFont = IBM_Plex_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex-thai",
});

const monoFont = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "Health Safe — ระบบดูแลสุขภาพประจำวันและแจ้งเหตุฉุกเฉินผู้สูงอายุผ่าน LINE",
  description:
    "บริการเช็กอินสุขภาพประจำวันและแจ้งเตือนฉุกเฉิน SOS เชื่อมผู้สูงอายุกับลูกหลานผ่าน LINE Official Account",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="th"
      className={`${promptFont.variable} ${plexThaiFont.variable} ${monoFont.variable}`}
    >
      <body className="min-h-screen flex flex-col selection:bg-emerald-200 selection:text-emerald-950">
        {children}
      </body>
    </html>
  );
}
