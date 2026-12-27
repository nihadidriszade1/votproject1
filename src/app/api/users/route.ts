import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { getDb, hashPin, normalizePhone } from "@/lib/db";

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (!session || session.systemRole !== "ADMIN") {
    return NextResponse.json({ error: "Yalnız Admin yeni işçi əlavə edə bilər" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const fullName = String(body.fullName || "").trim();
    const phone = normalizePhone(String(body.phone || ""));
    const pin = String(body.pin || "1234").trim();
    const systemRole = ["ADMIN", "TRAINER", "EMPLOYEE"].includes(body.systemRole)
      ? body.systemRole
      : "EMPLOYEE";
    const jobRoleId = body.jobRoleId ? String(body.jobRoleId) : null;

    if (!fullName || phone.length < 8 || pin.length !== 4) {
      return NextResponse.json(
        { error: "Ad/soyad, düzgün telefon nömrəsi və 4 rəqəmli PIN tələb olunur" },
        { status: 400 }
      );
    }

    const db = getDb();
    const id = `u_${crypto.randomUUID().slice(0, 10)}`;
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO users (id, company_id, full_name, phone, pin_hash, system_role, job_role_id, status, started_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?)`
    ).run(id, session.companyId, fullName, phone, hashPin(pin), systemRole, jobRoleId, now);

    return NextResponse.json({ ok: true, id, phone, pin });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("UNIQUE")) {
      return NextResponse.json(
        { error: "Bu telefon nömrəsi şirkətdə artıq qeydiyyatdadır" },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "İşçi əlavə edilərkən xəta baş verdi" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const session = await getCurrentSession();
  if (!session || session.systemRole !== "ADMIN") {
    return NextResponse.json({ error: "Yalnız Admin statusu dəyişə bilər" }, { status: 403 });
  }

  const body = await req.json();
  const userId = String(body.userId || "");
  const status = body.status === "DEPARTED" ? "DEPARTED" : "ACTIVE";
  const db = getDb();
  const now = new Date().toISOString();

  db.prepare(
    `UPDATE users
     SET status = ?, departed_at = CASE WHEN ? = 'DEPARTED' THEN ? ELSE NULL END
     WHERE id = ? AND company_id = ?`
  ).run(status, status, now, userId, session.companyId);

  return NextResponse.json({ ok: true });
}
