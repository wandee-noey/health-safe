export type BloodPressureAssessment = "normal" | "high" | "low";

export type BloodPressureParseResult =
  | {
      kind: "reading";
      systolic: number;
      diastolic: number;
      status: "good" | "unwell";
      assessment: BloodPressureAssessment;
      assessmentLabel: string;
      symptoms: string | null;
      note: string | null;
    }
  | { kind: "prompt" }
  | { kind: "invalid_range"; systolic: number; diastolic: number; reason: string }
  | { kind: "none" };

const BP_KEYWORD_REGEX = /(ความดัน(?:โลหิต)?|วัดความดัน|บันทึกความดัน|กรอกความดัน|\bbp\b)/i;
const UNWELL_HINT_REGEX = /(ไม่สบาย|ไม่ค่อยสบาย|เวียนหัว|ปวดหัว|มึนหัว|หน้ามืด|เหนื่อย|มีไข้|แน่นหน้าอก)/;

export function assessBloodPressure(
  systolic: number,
  diastolic: number
): { assessment: BloodPressureAssessment; label: string } {
  if (systolic >= 140 || diastolic >= 90) {
    return {
      assessment: "high",
      label: "ความดันสูงกว่าเกณฑ์ปกติ (ควรพักผ่อนและแจ้งผู้ดูแล)",
    };
  }
  if (systolic < 90 || diastolic < 60) {
    return {
      assessment: "low",
      label: "ความดันต่ำกว่าเกณฑ์ปกติ (ควรนั่งพักและแจ้งผู้ดูแล)",
    };
  }
  return {
    assessment: "normal",
    label: "อยู่ในเกณฑ์ปกติ",
  };
}

function validatePhysiologicalRange(
  systolic: number,
  diastolic: number
): string | null {
  if (systolic < 60 || systolic > 260 || diastolic < 30 || diastolic > 160) {
    return "ค่าความดันอยู่นอกช่วงปกติที่เป็นไปได้ (ตัวบน 60–260 และตัวล่าง 30–160 mmHg)";
  }
  if (systolic <= diastolic) {
    return "ค่าความดันตัวบน (SYS) ต้องมากกว่าตัวล่าง (DIA) เช่น 120/80";
  }
  return null;
}

/**
 * ตรวจจับข้อความค่าความดันโลหิตจากแชท LINE OA
 * รองรับทั้ง:
 * 1) รูปแบบตัวเลขคั่นด้วย / หรือ - เช่น "120/80", "135 / 85", "สบายดี 120/80", "ไม่สบาย 150/95"
 * 2) รูปแบบระบุคีย์เวิร์ด เช่น "ความดัน 120/80", "ความดัน 120 80", "ความดัน ตัวบน 125 ตัวล่าง 82", "BP 130/85"
 * 3) คีย์เวิร์ดอย่างเดียว เช่น "ความดัน", "บันทึกความดัน", "กรอกความดัน" -> คืน kind: "prompt"
 */
export function parseBloodPressureMessage(rawText: string): BloodPressureParseResult {
  const text = rawText.trim();
  if (!text) return { kind: "none" };

  const hasKeyword = BP_KEYWORD_REGEX.test(text);

  // 1) Try slash/dash pair: e.g., "120/80", "ความดัน 135 / 85", "120-80"
  const slashMatch = text.match(/(?<!\d)(\d{2,3})\s*[/\\-]\s*(\d{2,3})(?!\d)/);

  // 2) Try keyword + space/word separated pair: e.g., "ความดัน 120 80", "ความดัน ตัวบน 125 ตัวล่าง 82"
  let systolic: number | null = null;
  let diastolic: number | null = null;

  if (slashMatch) {
    systolic = Number(slashMatch[1]);
    diastolic = Number(slashMatch[2]);
  } else if (hasKeyword) {
    const nums = text.match(/(?<!\d)\d{2,3}(?!\d)/g);
    if (nums && nums.length >= 2) {
      systolic = Number(nums[0]);
      diastolic = Number(nums[1]);
    }
  }

  if (systolic !== null && diastolic !== null) {
    const rangeErr = validatePhysiologicalRange(systolic, diastolic);
    if (rangeErr) {
      // Only report invalid_range when user explicitly signaled BP intent via keyword
      // so dates like "19/11" without keyword are ignored safely.
      if (hasKeyword) {
        return { kind: "invalid_range", systolic, diastolic, reason: rangeErr };
      }
      return { kind: "none" };
    }

    const { assessment, label } = assessBloodPressure(systolic, diastolic);
    const hasUnwellHint = UNWELL_HINT_REGEX.test(text);
    const status: "good" | "unwell" =
      hasUnwellHint || assessment !== "normal" ? "unwell" : "good";

    const symptoms =
      assessment === "high"
        ? `ความดันโลหิตสูง (${systolic}/${diastolic} mmHg)`
        : assessment === "low"
        ? `ความดันโลหิตต่ำ (${systolic}/${diastolic} mmHg)`
        : hasUnwellHint
        ? "แจ้งอาการไม่ค่อยสบายพร้อมค่าความดันผ่าน LINE OA"
        : null;

    return {
      kind: "reading",
      systolic,
      diastolic,
      status,
      assessment,
      assessmentLabel: label,
      symptoms,
      note: `บันทึกความดันผ่านแชท LINE OA (${text})`,
    };
  }

  if (hasKeyword) {
    return { kind: "prompt" };
  }

  return { kind: "none" };
}
