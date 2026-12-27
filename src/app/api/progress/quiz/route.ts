import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const lessonId = String(body.lessonId || "");
    const answers: number[] = Array.isArray(body.answers) ? body.answers : [];
    const videoWatched = Boolean(body.videoWatched ?? true);

    const db = getDb();
    const lesson = db
      .prepare(
        "SELECT id, pass_score, status FROM lessons WHERE id = ? AND company_id = ?"
      )
      .get(lessonId, session.companyId) as
      | { id: string; pass_score: number; status: string }
      | undefined;

    if (!lesson || lesson.status !== "PUBLISHED") {
      return NextResponse.json(
        { error: "Yalnız dərc olunmuş təlimatların testi keçilə bilər" },
        { status: 404 }
      );
    }

    const questions = db
      .prepare(
        "SELECT id, correct_index FROM quiz_questions WHERE lesson_id = ? AND company_id = ? ORDER BY question_order ASC"
      )
      .all(lessonId, session.companyId) as Array<{ id: string; correct_index: number }>;

    if (questions.length === 0) {
      return NextResponse.json({ error: "Bu təlimatda test sualı yoxdur" }, { status: 400 });
    }

    let correctCount = 0;
    questions.forEach((q, idx) => {
      if (Number(answers[idx]) === Number(q.correct_index)) {
        correctCount += 1;
      }
    });

    const score = Math.round((correctCount / questions.length) * 100);
    const passed = score >= lesson.pass_score ? 1 : 0;
    const now = new Date().toISOString();

    const existing = db
      .prepare(
        "SELECT id, quiz_attempts, best_score, quiz_passed, quiz_passed_at FROM employee_progress WHERE company_id = ? AND user_id = ? AND lesson_id = ?"
      )
      .get(session.companyId, session.id, lessonId) as
      | {
          id: string;
          quiz_attempts: number;
          best_score: number;
          quiz_passed: number;
          quiz_passed_at: string | null;
        }
      | undefined;

    if (existing) {
      const nextBest = Math.max(existing.best_score, score);
      const nextPassed = existing.quiz_passed === 1 || passed === 1 ? 1 : 0;
      const nextPassedAt = existing.quiz_passed_at || (passed === 1 ? now : null);

      db.prepare(
        `UPDATE employee_progress
         SET video_watched = CASE WHEN ? = 1 THEN 1 ELSE video_watched END,
             quiz_attempts = quiz_attempts + 1,
             best_score = ?,
             quiz_passed = ?,
             quiz_passed_at = ?,
             updated_at = ?
         WHERE id = ? AND company_id = ?`
      ).run(
        videoWatched ? 1 : 0,
        nextBest,
        nextPassed,
        nextPassedAt,
        now,
        existing.id,
        session.companyId
      );
    } else {
      db.prepare(
        `INSERT INTO employee_progress (
          id, company_id, user_id, lesson_id, video_watched, quiz_attempts, best_score,
          quiz_passed, quiz_passed_at, practical_confirmed, updated_at
        ) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, 0, ?)`
      ).run(
        `pr_${crypto.randomUUID().slice(0, 10)}`,
        session.companyId,
        session.id,
        lessonId,
        videoWatched ? 1 : 0,
        score,
        passed,
        passed ? now : null,
        now
      );
    }

    return NextResponse.json({
      ok: true,
      score,
      correctCount,
      total: questions.length,
      passed: passed === 1,
      passScore: lesson.pass_score,
    });
  } catch (err) {
    console.error("Quiz submit error:", err);
    return NextResponse.json({ error: "Test göndərilərkən xəta baş verdi" }, { status: 500 });
  }
}
