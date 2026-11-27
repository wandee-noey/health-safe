import type {
  CaregiverLinkRecord,
  DbRole,
  HealthLogRecord,
  SosAlertRecord,
  UserRecord,
} from "./types";

interface FallbackStore {
  users: UserRecord[];
  links: { id: number; elderly_id: number; caregiver_id: number; relationship: string; created_at: string }[];
  logs: HealthLogRecord[];
  sos: SosAlertRecord[];
}

declare global {
  // eslint-disable-next-line no-var
  var __hsFallbackStore: FallbackStore | undefined;
}

function nowStr(): string {
  return new Date().toISOString().slice(0, 19).replace("T", " ");
}

export function getFallbackStore(): FallbackStore {
  if (!globalThis.__hsFallbackStore) {
    const now = nowStr();
    globalThis.__hsFallbackStore = {
      users: [
        {
          id: 1,
          line_user_id: "demo_elderly_01",
          display_name: "คุณยายสมศรี ใจดี",
          picture_url: null,
          phone: "081-234-5678",
          role: "elderly",
          is_onboarded: 1,
          family_code: "849201",
          blood_type: "O",
          chronic_note: "ความดันโลหิตสูง (ทานยาหลังอาหารเช้า)",
          is_active: 1,
          created_at: now,
          updated_at: now,
        },
        {
          id: 2,
          line_user_id: "demo_elderly_02",
          display_name: "คุณตาวิชัย สุขเกษม",
          picture_url: null,
          phone: "089-876-5432",
          role: "elderly",
          is_onboarded: 1,
          family_code: "512940",
          blood_type: "A",
          chronic_note: "เบาหวานชนิดที่ 2, ข้อเข่าเสื่อม",
          is_active: 1,
          created_at: now,
          updated_at: now,
        },
        {
          id: 3,
          line_user_id: "demo_caregiver_01",
          display_name: "พิมพ์ชนก ใจดี (หลานสาว)",
          picture_url: null,
          phone: "086-555-1920",
          role: "caregiver",
          is_onboarded: 1,
          family_code: null,
          blood_type: null,
          chronic_note: null,
          is_active: 1,
          created_at: now,
          updated_at: now,
        },
        {
          id: 4,
          line_user_id: null,
          username: "admin",
          display_name: "ผู้ดูแลระบบ Health Safe",
          picture_url: null,
          phone: "02-999-8888",
          role: "admin",
          is_onboarded: 1,
          family_code: null,
          blood_type: null,
          chronic_note: null,
          is_active: 1,
          created_at: now,
          updated_at: now,
        },
      ],
      links: [
        { id: 1, elderly_id: 1, caregiver_id: 3, relationship: "หลานสาว", created_at: now },
        { id: 2, elderly_id: 2, caregiver_id: 3, relationship: "หลานสาว", created_at: now },
      ],
      logs: [
        {
          id: 1,
          elderly_id: 1,
          status: "good",
          symptoms: null,
          systolic: 124,
          diastolic: 78,
          note: "นอนหลับดี ทานอาหารเช้าและยาครบแล้ว",
          source: "web",
          line_notified: 1,
          created_at: now,
        },
        {
          id: 2,
          elderly_id: 2,
          status: "unwell",
          symptoms: "เวียนศีรษะ, อ่อนเพลีย",
          systolic: 142,
          diastolic: 88,
          note: "ตื่นเช้าแล้วมึนหัวเล็กน้อย พักนั่งดื่มน้ำแล้ว",
          source: "liff",
          line_notified: 1,
          created_at: now,
        },
      ],
      sos: [
        {
          id: 1,
          elderly_id: 2,
          status: "pending",
          latitude: 13.96489,
          longitude: 100.58721,
          message: "หน้ามืดในห้องนั่งเล่น ต้องการให้คนมาช่วยดู",
          source: "web",
          acknowledged_by: null,
          acknowledged_at: null,
          resolved_at: null,
          line_notified: 1,
          created_at: now,
        },
      ],
    };
  }
  return globalThis.__hsFallbackStore;
}

export function getEnrichedLinksFromFallback(): CaregiverLinkRecord[] {
  const store = getFallbackStore();
  return store.links
    .map((lk) => {
      const e = store.users.find((u) => u.id === lk.elderly_id);
      const c = store.users.find((u) => u.id === lk.caregiver_id);
      if (!e || !c) return null;
      return {
        id: lk.id,
        elderly_id: lk.elderly_id,
        caregiver_id: lk.caregiver_id,
        relationship: lk.relationship,
        elderly_name: e.display_name,
        elderly_phone: e.phone,
        elderly_family_code: e.family_code,
        elderly_chronic_note: e.chronic_note,
        elderly_blood_type: e.blood_type,
        caregiver_name: c.display_name,
        caregiver_phone: c.phone,
        caregiver_line_user_id: c.line_user_id,
        created_at: lk.created_at,
      };
    })
    .filter((x): x is CaregiverLinkRecord => x !== null);
}

export function findDemoUserByRole(role: DbRole): UserRecord | undefined {
  const store = getFallbackStore();
  return store.users.find((u) => u.role === role && u.is_active === 1);
}
