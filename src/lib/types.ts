export type DbRole = "elderly" | "caregiver" | "admin";
export type UserRole = "elderly" | "caregiver";
export type AppRole = "guest" | DbRole;

export interface UserRecord {
  id: number;
  line_user_id: string | null;
  username?: string | null;
  display_name: string;
  picture_url: string | null;
  phone: string | null;
  role: DbRole;
  is_onboarded: number;
  family_code: string | null;
  blood_type: string | null;
  chronic_note: string | null;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface HealthLogRecord {
  id: number;
  elderly_id: number;
  elderly_name?: string;
  elderly_phone?: string | null;
  status: "good" | "unwell";
  symptoms: string | null;
  systolic: number | null;
  diastolic: number | null;
  note: string | null;
  source: "web" | "liff" | "line_chat";
  line_notified: number;
  created_at: string;
}

export interface SosAlertRecord {
  id: number;
  elderly_id: number;
  elderly_name?: string;
  elderly_phone?: string | null;
  elderly_blood_type?: string | null;
  elderly_chronic_note?: string | null;
  status: "pending" | "acknowledged" | "resolved";
  latitude: number | null;
  longitude: number | null;
  message: string | null;
  source: "web" | "liff" | "line_chat";
  acknowledged_by: number | null;
  acknowledged_by_name?: string | null;
  acknowledged_at: string | null;
  resolved_at: string | null;
  line_notified: number;
  created_at: string;
}

export interface CaregiverLinkRecord {
  id: number;
  elderly_id: number;
  caregiver_id: number;
  relationship: string;
  elderly_name: string;
  elderly_phone: string | null;
  elderly_family_code: string | null;
  elderly_chronic_note: string | null;
  elderly_blood_type: string | null;
  caregiver_name: string;
  caregiver_phone: string | null;
  caregiver_line_user_id: string | null;
  created_at: string;
}
