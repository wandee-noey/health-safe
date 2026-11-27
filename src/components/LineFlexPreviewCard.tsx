"use client";

import { MapPin, MessageCircle, PhoneCall } from "lucide-react";

export interface FlexPreviewData {
  type: "health" | "sos";
  elderlyName: string;
  elderlyPhone?: string | null;
  status?: "good" | "unwell";
  symptoms?: string | null;
  systolic?: number | null;
  diastolic?: number | null;
  note?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  message?: string | null;
  timestampText: string;
}

export function LineFlexPreviewCard({ data }: { data: FlexPreviewData }) {
  const isSos = data.type === "sos";
  const isGood = data.type === "health" && data.status === "good";

  const headerBg = isSos
    ? "bg-red-600"
    : isGood
    ? "bg-emerald-600"
    : "bg-amber-600";

  const headerTitle = isSos
    ? "ขอความช่วยเหลือฉุกเฉินด่วน!"
    : isGood
    ? "รายงานสุขภาพ: สบายดี"
    : "รายงานสุขภาพ: รู้สึกไม่ค่อยสบาย";

  const hasGps =
    data.latitude !== null &&
    data.latitude !== undefined &&
    data.longitude !== null &&
    data.longitude !== undefined;

  return (
    <div className="rounded-2xl bg-[#8cabd9] p-4 shadow-inner border border-slate-300">
      <div className="flex items-center gap-2 mb-3 text-xs font-semibold text-slate-800">
        <span className="w-5 h-5 rounded-full bg-[#06C755] text-white flex items-center justify-center">
          <MessageCircle className="w-3 h-3" />
        </span>
        ตัวอย่างการ์ดแจ้งเตือน Flex Message ในห้องแชท LINE OA
      </div>

      <div className="max-w-xs mx-auto bg-white rounded-2xl overflow-hidden shadow-md border border-black/5">
        <div className={`${headerBg} px-4 py-3 text-white`}>
          <div className="text-[10px] font-bold tracking-wider uppercase opacity-90">
            {isSos ? "🚨 HEALTH SAFE EMERGENCY SOS" : "HEALTH SAFE • รายงานประจำวัน"}
          </div>
          <div className="font-display font-bold text-base mt-0.5">
            {headerTitle}
          </div>
        </div>

        <div className="p-4 space-y-2.5 text-sm">
          <div>
            <div className="font-bold text-base text-[#11241d]">
              {data.elderlyName}
            </div>
            <div className="text-xs text-slate-500">เวลา: {data.timestampText}</div>
          </div>

          <hr className="border-slate-100" />

          {isSos ? (
            <div className="space-y-1.5 text-xs">
              <p className="font-semibold text-red-800 text-sm">
                {data.message || "กดปุ่มฉุกเฉิน SOS ต้องการความช่วยเหลือเร่งด่วน"}
              </p>
              {data.elderlyPhone && (
                <p className="text-slate-600 flex items-center gap-1">
                  <PhoneCall className="w-3.5 h-3.5 text-slate-400" />
                  เบอร์ติดต่อ: {data.elderlyPhone}
                </p>
              )}
              <p className="text-slate-600 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-red-500" />
                {hasGps
                  ? `พิกัด: ${Number(data.latitude).toFixed(5)}, ${Number(
                      data.longitude
                    ).toFixed(5)}`
                  : "ไม่ได้แนบพิกัด GPS"}
              </p>
            </div>
          ) : (
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">สถานะ:</span>
                <span
                  className={`font-semibold text-right ${
                    isGood ? "text-emerald-700" : "text-amber-700"
                  }`}
                >
                  {isGood ? "วันนี้สบายดี ปกติ" : data.symptoms || "ไม่ค่อยสบาย"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">ความดันโลหิต:</span>
                <span className="font-medium text-slate-800">
                  {data.systolic && data.diastolic
                    ? `${data.systolic}/${data.diastolic} mmHg`
                    : "ไม่ได้ระบุ"}
                </span>
              </div>
              {data.note && (
                <div className="pt-1 text-slate-600 bg-slate-50 rounded-lg p-2">
                  หมายเหตุ: {data.note}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-4 pb-4 space-y-1.5">
          {isSos ? (
            <>
              <div className="w-full py-2 rounded-lg bg-red-600 text-white text-center text-xs font-bold">
                กดรับเรื่องช่วยเหลือทันที
              </div>
              {hasGps && (
                <a
                  href={`https://www.google.com/maps?q=${data.latitude},${data.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="block w-full py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-center text-xs font-semibold"
                >
                  เปิดพิกัด Google Maps
                </a>
              )}
            </>
          ) : (
            <div
              className={`w-full py-2 rounded-lg text-white text-center text-xs font-bold ${headerBg}`}
            >
              ดูรายละเอียดบนเว็บ Health Safe
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
