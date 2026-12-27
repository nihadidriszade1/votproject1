import { DatabaseSync } from "node:sqlite";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "bilikqal.db");

declare global {
  var __bilikqalDb: DatabaseSync | undefined;
  var __bilikqalSeeded: boolean | undefined;
}

export function hashPin(pin: string): string {
  return crypto
    .createHash("sha256")
    .update(`bilikqal_salt_v1:${pin.trim()}`)
    .digest("hex");
}

export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("994")) return `+${digits}`;
  if (digits.startsWith("0") && digits.length === 10) return `+994${digits.slice(1)}`;
  return `+${digits}`;
}

export function getDb(): DatabaseSync {
  if (!global.__bilikqalDb) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.mkdirSync(path.join(process.cwd(), "public", "uploads"), { recursive: true });
    const db = new DatabaseSync(DB_PATH);
    db.exec("PRAGMA foreign_keys = ON;");
    db.exec("PRAGMA journal_mode = WAL;");
    initSchema(db);
    global.__bilikqalDb = db;
  }

  if (!global.__bilikqalSeeded) {
    global.__bilikqalSeeded = true;
    // Lazy import to avoid circular dependency
    const { seedIfEmpty } = require("./seed");
    seedIfEmpty(global.__bilikqalDb);
  }

  return global.__bilikqalDb;
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS companies (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      industry TEXT NOT NULL DEFAULT 'restaurant',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS roles (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      name_az TEXT NOT NULL,
      name_ru TEXT NOT NULL,
      target_autonomy_days INTEGER NOT NULL DEFAULT 14
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      pin_hash TEXT NOT NULL,
      system_role TEXT NOT NULL CHECK(system_role IN ('ADMIN', 'TRAINER', 'EMPLOYEE')),
      job_role_id TEXT REFERENCES roles(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE', 'DEPARTED')),
      started_at TEXT NOT NULL,
      departed_at TEXT,
      autonomy_achieved_at TEXT,
      UNIQUE(company_id, phone)
    );

    CREATE TABLE IF NOT EXISTS lessons (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      job_role_id TEXT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
      onboarding_phase INTEGER NOT NULL DEFAULT 30 CHECK(onboarding_phase IN (30, 60, 90)),
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      author_user_id TEXT NOT NULL REFERENCES users(id),
      author_name_snapshot TEXT NOT NULL,
      video_path TEXT,
      video_deleted INTEGER NOT NULL DEFAULT 0,
      video_deleted_at TEXT,
      video_deleted_reason TEXT,
      duration_seconds INTEGER NOT NULL DEFAULT 90,
      consent_given INTEGER NOT NULL DEFAULT 0,
      consent_person_name TEXT NOT NULL,
      consent_given_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT', 'AI_PROCESSED', 'PUBLISHED')),
      ai_provider TEXT,
      transcript TEXT,
      pass_score INTEGER NOT NULL DEFAULT 80,
      approved_by_user_id TEXT REFERENCES users(id),
      approved_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS lesson_steps (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
      step_order INTEGER NOT NULL,
      timestamp_label TEXT NOT NULL DEFAULT '00:00',
      title TEXT NOT NULL,
      instruction TEXT NOT NULL,
      is_unclear INTEGER NOT NULL DEFAULT 0,
      unclear_note TEXT,
      is_safety_hygiene INTEGER NOT NULL DEFAULT 0,
      safety_confirmed INTEGER NOT NULL DEFAULT 0,
      safety_confirmed_by TEXT,
      safety_confirmed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS quiz_questions (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
      question_order INTEGER NOT NULL,
      question TEXT NOT NULL,
      options_json TEXT NOT NULL,
      correct_index INTEGER NOT NULL,
      is_safety_related INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS employee_progress (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
      video_watched INTEGER NOT NULL DEFAULT 0,
      quiz_attempts INTEGER NOT NULL DEFAULT 0,
      best_score INTEGER NOT NULL DEFAULT 0,
      quiz_passed INTEGER NOT NULL DEFAULT 0,
      quiz_passed_at TEXT,
      practical_confirmed INTEGER NOT NULL DEFAULT 0,
      practical_confirmed_by TEXT REFERENCES users(id),
      practical_confirmed_at TEXT,
      practical_note TEXT,
      updated_at TEXT NOT NULL,
      UNIQUE(company_id, user_id, lesson_id)
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_users_company ON users(company_id);
    CREATE INDEX IF NOT EXISTS idx_lessons_company ON lessons(company_id);
    CREATE INDEX IF NOT EXISTS idx_steps_lesson ON lesson_steps(lesson_id, company_id);
    CREATE INDEX IF NOT EXISTS idx_quiz_lesson ON quiz_questions(lesson_id, company_id);
    CREATE INDEX IF NOT EXISTS idx_progress_company ON employee_progress(company_id, user_id);
  `);

  // Köhnə bazalar üçün: AI-nin niyə işləmədiyi təlimçiyə göstərilir
  const lessonColumns = db.prepare("PRAGMA table_info(lessons)").all() as Array<{ name: string }>;
  if (!lessonColumns.some((c) => c.name === "ai_error")) {
    db.exec("ALTER TABLE lessons ADD COLUMN ai_error TEXT");
  }
}
