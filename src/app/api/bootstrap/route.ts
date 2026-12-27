import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { getCurrentSession } from "@/lib/auth";
import { getDb } from "@/lib/db";

function daysBetween(startIso: string, endIso?: string | null): number {
  const start = new Date(startIso).getTime();
  const end = endIso ? new Date(endIso).getTime() : Date.now();
  return Math.max(1, Math.round((end - start) / (1000 * 60 * 60 * 24)));
}

export async function GET(req: Request) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const cid = session.companyId;

  const company = db
    .prepare("SELECT id, name, slug, industry, created_at FROM companies WHERE id = ?")
    .get(cid) as { id: string; name: string; slug: string; industry: string; created_at: string };

  const roles = db
    .prepare("SELECT id, name_az, name_ru, target_autonomy_days FROM roles WHERE company_id = ? ORDER BY name_az ASC")
    .all(cid) as Array<{ id: string; name_az: string; name_ru: string; target_autonomy_days: number }>;

  const usersRaw = db
    .prepare(
      `SELECT u.id, u.full_name, u.phone, u.system_role, u.job_role_id, r.name_az as job_role_name,
              u.status, u.started_at, u.departed_at, u.autonomy_achieved_at
       FROM users u
       LEFT JOIN roles r ON r.id = u.job_role_id AND r.company_id = u.company_id
       WHERE u.company_id = ?
       ORDER BY u.status ASC, u.started_at DESC`
    )
    .all(cid) as Array<{
    id: string;
    full_name: string;
    phone: string;
    system_role: "ADMIN" | "TRAINER" | "EMPLOYEE";
    job_role_id: string | null;
    job_role_name: string | null;
    status: "ACTIVE" | "DEPARTED";
    started_at: string;
    departed_at: string | null;
    autonomy_achieved_at: string | null;
  }>;

  const users = usersRaw.map((u) => {
    const daysSinceStart = daysBetween(u.started_at, u.departed_at);
    const currentPhase = daysSinceStart <= 30 ? 30 : daysSinceStart <= 60 ? 60 : 90;
    const autonomyDays = u.autonomy_achieved_at
      ? daysBetween(u.started_at, u.autonomy_achieved_at)
      : null;
    return {
      ...u,
      daysSinceStart,
      currentPhase,
      autonomyDays,
    };
  });

  const lessonsRaw = db
    .prepare(
      `SELECT l.*, r.name_az as job_role_name, u.status as author_current_status
       FROM lessons l
       JOIN roles r ON r.id = l.job_role_id AND r.company_id = l.company_id
       LEFT JOIN users u ON u.id = l.author_user_id AND u.company_id = l.company_id
       WHERE l.company_id = ?
       ORDER BY
         CASE l.status WHEN 'AI_PROCESSED' THEN 1 WHEN 'DRAFT' THEN 2 ELSE 3 END,
         l.created_at DESC`
    )
    .all(cid) as Array<Record<string, unknown>>;

  const stepsAll = db
    .prepare("SELECT * FROM lesson_steps WHERE company_id = ? ORDER BY step_order ASC")
    .all(cid) as Array<Record<string, unknown>>;

  const quizAll = db
    .prepare("SELECT * FROM quiz_questions WHERE company_id = ? ORDER BY question_order ASC")
    .all(cid) as Array<Record<string, unknown>>;

  const lessons = lessonsRaw.map((l) => {
    const steps = stepsAll.filter((s) => s.lesson_id === l.id);
    const quiz = quizAll
      .filter((q) => q.lesson_id === l.id)
      .map((q) => ({
        ...q,
        options: JSON.parse(String(q.options_json || "[]")),
      }));
    const unclearCount = steps.filter((s) => Number(s.is_unclear) === 1).length;
    const safetyTotal = steps.filter((s) => Number(s.is_safety_hygiene) === 1).length;
    const safetyConfirmed = steps.filter(
      (s) => Number(s.is_safety_hygiene) === 1 && Number(s.safety_confirmed) === 1
    ).length;

    return {
      ...l,
      steps,
      quiz,
      unclearCount,
      safetyTotal,
      safetyConfirmed,
    };
  });

  const progress = db
    .prepare("SELECT * FROM employee_progress WHERE company_id = ?")
    .all(cid) as Array<{
    id: string;
    user_id: string;
    lesson_id: string;
    video_watched: number;
    quiz_attempts: number;
    best_score: number;
    quiz_passed: number;
    quiz_passed_at: string | null;
    practical_confirmed: number;
    practical_confirmed_by: string | null;
    practical_confirmed_at: string | null;
    practical_note: string | null;
  }>;

  // Compute the 3 core requested KPIs + Knowledge Retention metric
  const employeesOnly = users.filter((u) => u.system_role === "EMPLOYEE");
  const autonomyValues = employeesOnly
    .map((u) => u.autonomyDays)
    .filter((v): v is number => v !== null);
  const avgAutonomyDays =
    autonomyValues.length > 0
      ? Math.round(autonomyValues.reduce((a, b) => a + b, 0) / autonomyValues.length)
      : 14;

  const departedWithin90 = employeesOnly.filter(
    (u) => u.status === "DEPARTED" && u.daysSinceStart <= 90
  ).length;
  const turnover90Rate =
    employeesOnly.length > 0
      ? Math.round((departedWithin90 / employeesOnly.length) * 100)
      : 0;

  const attemptedProgress = progress.filter((p) => p.quiz_attempts > 0);
  const passedProgress = attemptedProgress.filter((p) => p.quiz_passed === 1);
  const quizPassRate =
    attemptedProgress.length > 0
      ? Math.round((passedProgress.length / attemptedProgress.length) * 100)
      : 100;

  const publishedLessons = lessons.filter((l) => String((l as Record<string, unknown>).status) === "PUBLISHED");
  const retainedFromDeparted = publishedLessons.filter(
    (l) => String((l as Record<string, unknown>).author_current_status) === "DEPARTED"
  ).length;

  const origin = new URL(req.url).origin;
  const qrLoginUrl = `${origin}/?company=${encodeURIComponent(company.slug)}`;
  const qrDataUrl = await QRCode.toDataURL(qrLoginUrl, {
    width: 240,
    margin: 2,
    color: { dark: "#0f172a", light: "#ffffff" },
  });

  return NextResponse.json({
    session,
    company,
    roles,
    users,
    lessons,
    progress,
    kpis: {
      avgAutonomyDays,
      turnover90Rate,
      quizPassRate,
      totalPublishedLessons: publishedLessons.length,
      pendingReviewLessons: lessons.filter(
        (l) => String((l as Record<string, unknown>).status) === "AI_PROCESSED"
      ).length,
      retainedFromDeparted,
    },
    qrLoginUrl,
    qrDataUrl,
  });
}
