import type { AppRole, DbRole } from "./types";

export interface RoleMeta {
  role: AppRole;
  labelTh: string;
  labelEn: string;
  homePath: string;
  badgeClass: string;
  description: string;
}

export const ROLE_META: Record<AppRole, RoleMeta> = {
  guest: {
    role: "guest",
    labelTh: "ผู้เยี่ยมชม (Guest)",
    labelEn: "Guest",
    homePath: "/",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-300",
    description:
      "ผู้ใช้งานทั่วไปที่ยังไม่ได้เข้าสู่ระบบ ดูรายละเอียดบริการ Health Safe และเข้าสู่ระบบผ่าน LINE",
  },
  elderly: {
    role: "elderly",
    labelTh: "ผู้สูงอายุ (Elderly)",
    labelEn: "Elderly",
    homePath: "/elderly",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-300",
    description:
      "กดปุ่มรายงานสุขภาพประจำวัน (สบายดี/ไม่สบาย) กดปุ่มฉุกเฉิน SOS พร้อมพิกัด GPS และดูสถานะการช่วยเหลือ",
  },
  caregiver: {
    role: "caregiver",
    labelTh: "ลูกหลาน / ผู้ดูแล (Caregiver)",
    labelEn: "Caregiver",
    homePath: "/caregiver",
    badgeClass: "bg-sky-50 text-sky-800 border-sky-300",
    description:
      "ผูกบัญชีด้วยรหัสครอบครัว 6 หลัก รับแจ้งเตือนผ่าน LINE OA ดูประวัติสุขภาพเฉพาะครอบครัวตนเอง และกดรับเรื่อง SOS",
  },
  admin: {
    role: "admin",
    labelTh: "ผู้ดูแลระบบหลังบ้าน (Admin)",
    labelEn: "Admin",
    homePath: "/admin",
    badgeClass: "bg-amber-50 text-amber-900 border-amber-300",
    description:
      "เข้าใช้งานระบบหลังบ้านแยกส่วน (/admin) ด้วย Username/Password มอนิเตอร์เหตุฉุกเฉินทั้งระบบ จัดการผู้ใช้ และควบคุมสิทธิ์ RBAC",
  },
};

export interface RbacPermissionRow {
  id: string;
  category: string;
  feature: string;
  description: string;
  guest: boolean;
  elderly: boolean;
  caregiver: boolean;
  admin: boolean;
}

export const RBAC_MATRIX: RbacPermissionRow[] = [
  {
    id: "view_landing",
    category: "การเข้าถึงเว็บหลัก & ยืนยันตัวตน",
    feature: "เข้าชมหน้าแรกเว็บบริการ Health Safe (/)",
    description: "ดูรายละเอียดการใช้งานและเพิ่มเพื่อน LINE OA (@160gslde)",
    guest: true,
    elderly: true,
    caregiver: true,
    admin: false,
  },
  {
    id: "line_login",
    category: "การเข้าถึงเว็บหลัก & ยืนยันตัวตน",
    feature: "เข้าสู่ระบบผู้ใช้งานด้วย LINE Login / LIFF",
    description: "ยืนยันตัวตนด้วยบัญชี LINE เพื่อเชื่อม line_user_id สำหรับแจ้งเตือน",
    guest: true,
    elderly: true,
    caregiver: true,
    admin: false,
  },
  {
    id: "submit_daily_health",
    category: "ฝั่งผู้สูงอายุ (/elderly & LINE Rich Menu)",
    feature: "กดปุ่มรายงานสุขภาพประจำวัน (สบายดี / ไม่ค่อยสบาย)",
    description: "บันทึกสถานะสุขภาพ อาการเบื้องต้น และความดันโลหิตผ่านเว็บหรือ LINE OA",
    guest: false,
    elderly: true,
    caregiver: false,
    admin: false,
  },
  {
    id: "trigger_sos",
    category: "ฝั่งผู้สูงอายุ (/elderly & LINE Rich Menu)",
    feature: "กดปุ่มขอความช่วยเหลือฉุกเฉิน (SOS) พร้อมส่งพิกัด GPS",
    description: "ส่งการ์ดฉุกเฉินพร้อมแผนที่ Google Maps ไปยัง LINE ของลูกหลานทันที",
    guest: false,
    elderly: true,
    caregiver: false,
    admin: false,
  },
  {
    id: "view_own_family_code",
    category: "ฝั่งผู้สูงอายุ (/elderly & LINE Rich Menu)",
    feature: "ดูรหัสครอบครัว 6 หลักของตนเอง และดูรายชื่อผู้ดูแล",
    description: "ใช้รหัส 6 หลักให้ลูกหลานในครอบครัวผูกบัญชีรับแจ้งเตือน",
    guest: false,
    elderly: true,
    caregiver: false,
    admin: false,
  },
  {
    id: "link_elderly_by_code",
    category: "ฝั่งลูกหลาน / ผู้ดูแล (/caregiver)",
    feature: "ผูกบัญชีดูแลผู้สูงอายุด้วยรหัสครอบครัว 6 หลัก",
    description: "เชื่อมต่อบัญชี LINE ของตนเองเข้ากับผู้สูงอายุในครอบครัว",
    guest: false,
    elderly: false,
    caregiver: true,
    admin: false,
  },
  {
    id: "receive_line_oa_alerts",
    category: "ฝั่งลูกหลาน / ผู้ดูแล (/caregiver)",
    feature: "รับแจ้งเตือน Flex Message ทาง LINE และดูข้อมูลเฉพาะครอบครัวตนเอง",
    description: "ดูประวัติสุขภาพและพิกัด SOS เฉพาะผู้สูงอายุที่ผูกไว้เท่านั้น (ดูบ้านอื่นไม่ได้)",
    guest: false,
    elderly: false,
    caregiver: true,
    admin: false,
  },
  {
    id: "acknowledge_resolve_sos",
    category: "การรับมือเหตุฉุกเฉิน (SOS Response)",
    feature: "กดรับเรื่อง (Acknowledge) และปิดเคสช่วยเหลือฉุกเฉิน (Resolve)",
    description: "ผู้ดูแลกดรับเรื่องของคนในบ้านตนเอง / เจ้าหน้าที่ Admin ช่วยรับเรื่องเหตุฉุกเฉินตกค้างจากหลังบ้านได้",
    guest: false,
    elderly: false,
    caregiver: true,
    admin: true,
  },
  {
    id: "switch_own_user_role",
    category: "การตั้งค่าโปรไฟล์ผู้ใช้ (/profile)",
    feature: "แก้ไขข้อมูลส่วนตัวและสลับบทบาทตนเอง (ผู้สูงอายุ <-> ผู้ดูแล)",
    description: "ผู้ใช้ LINE ปรับบทบาทของตัวเองระหว่างผู้สูงอายุกับผู้ดูแลได้ แต่ยกระดับเป็น Admin ไม่ได้",
    guest: false,
    elderly: true,
    caregiver: true,
    admin: false,
  },
  {
    id: "backoffice_login",
    category: "ระบบหลังบ้าน (/admin Backoffice)",
    feature: "เข้าสู่ระบบหลังบ้านด้วย Username / Password แยกส่วน (/admin/login)",
    description: "แยก Session ของเจ้าหน้าที่ผู้ดูแลระบบออกจากระบบ LINE ของผู้ใช้ทั่วไป 100%",
    guest: false,
    elderly: false,
    caregiver: false,
    admin: true,
  },
  {
    id: "manage_users_rbac",
    category: "ระบบหลังบ้าน (/admin Backoffice)",
    feature: "จัดการบัญชีผู้ใช้ทั้งหมด ปรับบทบาท ผูกครอบครัว และระงับบัญชี",
    description: "บริหารจัดการข้อมูลตาราง users และ caregiver_links รวมถึงสร้างบัญชี Admin เพิ่มเติม",
    guest: false,
    elderly: false,
    caregiver: false,
    admin: true,
  },
  {
    id: "monitor_all_system",
    category: "ระบบหลังบ้าน (/admin Backoffice)",
    feature: "มอนิเตอร์ภาพรวมสุขภาพและศูนย์เฝ้าระวังฉุกเฉิน SOS ทั้งระบบ",
    description: "ดูสถิติการเช็กอินรายวันและเหตุฉุกเฉินทั้งหมดแบบเรียลไทม์",
    guest: false,
    elderly: false,
    caregiver: false,
    admin: true,
  },
];

export function getHomeForRole(role: DbRole): string {
  return ROLE_META[role].homePath;
}
