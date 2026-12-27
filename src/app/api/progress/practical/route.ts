import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.systemRole === "EMPLOYEE") {
    return NextResponse.json(
      { error: "Yalnız Təlimçi və ya Admin praktiki bacarığı təsdiqləyə bilər" },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const userId = String(body.userId || "");
    const lessonId = String(body.lessonId || "");
    const note = String(body.note || "Yerində praktiki yoxlama uğurla keçildi").trim();

    const db = getDb();
    const targetUser = db
      .prepare("SELECT id, job_role_id, autonomy_achieved_at FROM users WHERE id = ? AND company_id = ?")
      .get(userId, session.companyId) as
      | { id: string; job_role_id: string | null; autonomy_achieved_at: string | null }
      | undefined;

    if (!targetUser) {
      return NextResponse.json({ error: "İşçi tapılmadı" }, { status: 404 });
    }

    const now = new Date().toISOString();
    const existing = db
      .prepare(
        "SELECT id FROM employee_progress WHERE company_id = ? AND user_id = ? AND lesson_id = ?"
      )
      .get(session.companyId, userId, lessonId) as { id: string } | undefined;

    if (existing) {
      db.prepare(
        `UPDATE employee_progress
         SET practical_confirmed = 1,
             practical_confirmed_by = ?,
             practical_confirmed_at = ?,
             practical_note = ?,
             updated_at = ?
         WHERE id = ? AND company_id = ?`
      ).run(session.id, now, note, now, existing.id, session.companyId);
    } else {
      db.prepare(
        `INSERT INTO employee_progress (
          id, company_id, user_id, lesson_id, video_watched, quiz_attempts, best_score,
          quiz_passed, practical_confirmed, practical_confirmed_by, practical_confirmed_at, practical_note, updated_at
        ) VALUES (?, ?, ?, ?, 1, 0, 0, 0, 1, ?, ?, ?, ?)`
      ).run(
        `pr_${crypto.randomUUID().slice(0, 10)}`,
        session.companyId,
        userId,
        lessonId,
        session.id,
        now,
        note,
        now
      );
    }

    // Check if employee completed all published Day-30 lessons for their role -> mark autonomy achieved!
    if (targetUser.job_role_id && !targetUser.autonomy_achieved_at) {
      const reqLessons = db
        .prepare(
          "SELECT id FROM lessons WHERE company_id = ? AND job_role_id = ? AND status = 'PUBLISHED' AND onboarding_phase = 30"
        )
        .all(session.companyId, targetUser.job_role_id) as Array<{ id: string }>;

      if (reqLessons.length > 0) {
        const confirmedCount = db
          .prepare(
            `SELECT COUNT(*) as cnt FROM employee_progress ep
             JOIN lessons l ON l.id = ep.lesson_id
             WHERE ep.company_id = ? AND ep.user_id = ? AND ep.practical_confirmed = 1
               AND l.job_role_id = ? AND l.status = 'PUBLISHED' AND l.onboarding_phase = 30`
          )
          .get(session.companyId, userId, targetUser.job_role_id) as { cnt: number };

        if (confirmedCount.cnt >= reqLessons.length) {
          db.prepare(
            "UPDATE users SET autonomy_achieved_at = ? WHERE id = ? AND company_id = ?"
          ).run(now, userId, session.companyId);
        }
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Practical confirm error:", err);
    return NextResponse.json({ error: "Təsdiq zamanı xəta baş verdi" }, { status: 500 });
  }
}
