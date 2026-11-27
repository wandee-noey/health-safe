-- ============================================================================
-- Health Safe (DIT205 RBAC + Web Application)
-- ระบบปุ่มกดรายงานสุขภาพประจำวันและขอความช่วยเหลือฉุกเฉินสำหรับผู้สูงอายุ
-- Database: MySQL 8.4 (CAMPP Port 3307 / phpMyAdmin)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `health_safe`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `health_safe`;

-- 1. ตารางผู้ใช้งานและสิทธิ์ RBAC (users)
--    - ผู้ใช้ทั่วไป (elderly / caregiver): ล็อกอินด้วย LINE (มี line_user_id)
--    - ผู้ดูแลระบบหลังบ้าน (admin): ล็อกอินแยกที่ /admin/login ด้วย username / password_hash
CREATE TABLE IF NOT EXISTS `users` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `line_user_id` VARCHAR(64) NULL,
  `username` VARCHAR(64) NULL,
  `password_hash` VARCHAR(255) NULL,
  `display_name` VARCHAR(120) NOT NULL,
  `picture_url` VARCHAR(512) NULL,
  `phone` VARCHAR(32) NULL,
  `role` VARCHAR(20) NOT NULL DEFAULT 'elderly', -- 'elderly' | 'caregiver' | 'admin'
  `is_onboarded` TINYINT(1) NOT NULL DEFAULT 0,
  `family_code` VARCHAR(12) NULL,
  `blood_type` VARCHAR(8) NULL,
  `chronic_note` VARCHAR(255) NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_line_user_id` (`line_user_id`),
  UNIQUE KEY `uq_users_username` (`username`),
  UNIQUE KEY `uq_users_family_code` (`family_code`),
  KEY `idx_users_role_active` (`role`, `is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. ตารางผูกความสัมพันธ์ระหว่างผู้สูงอายุกับญาติ/ผู้ดูแล (caregiver_links)
CREATE TABLE IF NOT EXISTS `caregiver_links` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `elderly_id` BIGINT UNSIGNED NOT NULL,
  `caregiver_id` BIGINT UNSIGNED NOT NULL,
  `relationship` VARCHAR(64) NOT NULL DEFAULT 'ลูกหลาน/ญาติ',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_elderly_caregiver` (`elderly_id`, `caregiver_id`),
  KEY `idx_caregiver_lookup` (`caregiver_id`, `elderly_id`),
  CONSTRAINT `fk_links_elderly` FOREIGN KEY (`elderly_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_links_caregiver` FOREIGN KEY (`caregiver_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. ตารางประวัติการกดรายงานสุขภาพประจำวัน (health_logs)
CREATE TABLE IF NOT EXISTS `health_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `elderly_id` BIGINT UNSIGNED NOT NULL,
  `status` VARCHAR(20) NOT NULL, -- 'good' (สบายดี) | 'unwell' (ไม่ค่อยสบาย)
  `symptoms` VARCHAR(255) NULL,
  `systolic` INT NULL,
  `diastolic` INT NULL,
  `note` VARCHAR(500) NULL,
  `source` VARCHAR(20) NOT NULL DEFAULT 'web', -- 'web' | 'liff' | 'line_chat'
  `line_notified` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_health_elderly_created` (`elderly_id`, `created_at`),
  KEY `idx_health_created` (`created_at`),
  CONSTRAINT `fk_health_elderly` FOREIGN KEY (`elderly_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. ตารางประวัติการกดปุ่มขอความช่วยเหลือฉุกเฉิน SOS (sos_alerts)
CREATE TABLE IF NOT EXISTS `sos_alerts` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `elderly_id` BIGINT UNSIGNED NOT NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'pending', -- 'pending' | 'acknowledged' | 'resolved'
  `latitude` DECIMAL(10, 7) NULL,
  `longitude` DECIMAL(10, 7) NULL,
  `message` VARCHAR(500) NULL,
  `source` VARCHAR(20) NOT NULL DEFAULT 'web', -- 'web' | 'liff' | 'line_chat'
  `acknowledged_by` BIGINT UNSIGNED NULL,
  `acknowledged_at` DATETIME NULL,
  `resolved_at` DATETIME NULL,
  `line_notified` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_sos_status_created` (`status`, `created_at`),
  KEY `idx_sos_elderly_created` (`elderly_id`, `created_at`),
  KEY `idx_sos_ack_by` (`acknowledged_by`),
  CONSTRAINT `fk_sos_elderly` FOREIGN KEY (`elderly_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_sos_ack_user` FOREIGN KEY (`acknowledged_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
