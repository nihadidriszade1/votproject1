import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getDb } from "./db";

export const SESSION_COOKIE = "bilikqal_session";

export interface SessionUser {
  id: string;
  companyId: string;
  companyName: string;
  companySlug: string;
  fullName: string;
  phone: string;
  systemRole: "ADMIN" | "TRAINER" | "EMPLOYEE";
  jobRoleId: string | null;
  jobRoleName: string | null;
  status: "ACTIVE" | "DEPARTED";
  startedAt: string;
}

export async function createSession(userId: string, companyId: string): Promise<string> {
  const db = getDb();
  const token = crypto.randomBytes(32).toString("hex");
  const now = new Date();
  const expires = new Date(now.getTime() + 1000 * 60 * 60 * 24 * 7); // 7 days

  db.prepare(
    "INSERT INTO sessions (token, user_id, company_id, created_at, expires_at) VALUES (?, ?, ?, ?, ?)"
  ).run(token, userId, companyId, now.toISOString(), expires.toISOString());

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires,
  });

  return token;
}

export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = getDb();
    db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
  }
  cookieStore.delete(SESSION_COOKIE);
}

export async function getCurrentSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const db = getDb();
  const row = db
    .prepare(
      `SELECT
        u.id, u.company_id, c.name as company_name, c.slug as company_slug,
        u.full_name, u.phone, u.system_role, u.job_role_id, r.name_az as job_role_name,
        u.status, u.started_at, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id AND u.company_id = s.company_id
       JOIN companies c ON c.id = s.company_id
       LEFT JOIN roles r ON r.id = u.job_role_id
       WHERE s.token = ?`
    )
    .get(token) as
    | {
        id: string;
        company_id: string;
        company_name: string;
        company_slug: string;
        full_name: string;
        phone: string;
        system_role: "ADMIN" | "TRAINER" | "EMPLOYEE";
        job_role_id: string | null;
        job_role_name: string | null;
        status: "ACTIVE" | "DEPARTED";
        started_at: string;
        expires_at: string;
      }
    | undefined;

  if (!row) return null;
  if (new Date(row.expires_at) < new Date()) {
    db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
    return null;
  }

  return {
    id: row.id,
    companyId: row.company_id,
    companyName: row.company_name,
    companySlug: row.company_slug,
    fullName: row.full_name,
    phone: row.phone,
    systemRole: row.system_role,
    jobRoleId: row.job_role_id,
    jobRoleName: row.job_role_name,
    status: row.status,
    startedAt: row.started_at,
  };
}
