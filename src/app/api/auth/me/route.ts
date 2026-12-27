import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET() {
  const db = getDb();
  const session = await getCurrentSession();

  const companies = db
    .prepare("SELECT id, name, slug, industry FROM companies ORDER BY id ASC")
    .all() as Array<{ id: string; name: string; slug: string; industry: string }>;

  const demoUsers = db
    .prepare(
      `SELECT u.id, u.company_id, c.name as company_name, c.slug as company_slug,
              u.full_name, u.phone, u.system_role, r.name_az as job_role_name
       FROM users u
       JOIN companies c ON c.id = u.company_id
       LEFT JOIN roles r ON r.id = u.job_role_id
       WHERE u.status = 'ACTIVE'
       ORDER BY c.id ASC,
         CASE u.system_role WHEN 'ADMIN' THEN 1 WHEN 'TRAINER' THEN 2 ELSE 3 END,
         u.full_name ASC`
    )
    .all();

  return NextResponse.json({
    session,
    companies,
    demoUsers,
  });
}
