import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { getDb } from "@/lib/db";

interface StepInput {
  id?: string;
  timestamp_label: string;
  title: string;
  instruction: string;
  is_unclear: number;
  unclear_note: string | null;
  is_safety_hygiene: number;
  safety_confirmed: number;
}

interface QuizInput {
  id?: string;
  question: string;
  options: string[];
  correct_index: number;
  is_safety_related: number;
}

export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.systemRole === "EMPLOYEE") {
    return NextResponse.json(
      { error: "Yalnız Təlimçi və ya Admin təlimatı redaktə və təsdiq edə bilər" },
      { status: 403 }
    );
  }

  const { id: lessonId } = await context.params;
  const db = getDb();

  // Strict multi-tenant ownership check
  const existing = db
    .prepare("SELECT id, status FROM lessons WHERE id = ? AND company_id = ?")
    .get(lessonId, session.companyId) as { id: string; status: string } | undefined;

  if (!existing) {
    return NextResponse.json({ error: "Təlimat tapılmadı" }, { status: 404 });
  }

  try {
    const body = await req.json();
    const action = body.action === "publish" ? "publish" : "save";
    const title = String(body.title || "").trim();
    const description = String(body.description || "").trim();
    const passScore = Math.min(100, Math.max(50, Number(body.pass_score || 80)));
    const steps: StepInput[] = Array.isArray(body.steps) ? body.steps : [];
    const quiz: QuizInput[] = Array.isArray(body.quiz) ? body.quiz : [];

    if (!title || steps.length === 0) {
      return NextResponse.json(
        { error: "Başlıq və ən azı 1 addım olmalıdır" },
        { status: 400 }
      );
    }

    // Strict human-in-the-loop safety & anti-hallucination gate before publishing
    if (action === "publish") {
      const unresolvedUnclear = steps.filter((s) => Number(s.is_unclear) === 1);
      if (unresolvedUnclear.length > 0) {
        return NextResponse.json(
          {
            error: `Dərc etmək mümkün deyil: ${unresolvedUnclear.length} ədəd [AYDIN DEYİL] işarəli addım hələ yoxlanmayıb.`,
          },
          { status: 400 }
        );
      }

      const unconfirmedSafety = steps.filter(
        (s) => Number(s.is_safety_hygiene) === 1 && Number(s.safety_confirmed) !== 1
      );
      if (unconfirmedSafety.length > 0) {
        return NextResponse.json(
          {
            error: `Dərc etmək mümkün deyil: ${unconfirmedSafety.length} ədəd Təhlükəsizlik/Gigiyena addımı insan tərəfindən ayrıca təsdiqlənməyib.`,
          },
          { status: 400 }
        );
      }

      if (quiz.length === 0) {
        return NextResponse.json(
          { error: "Dərc etmək üçün ən azı 1 test sualı olmalıdır." },
          { status: 400 }
        );
      }
    }

    const now = new Date().toISOString();

    db.prepare(
      `UPDATE lessons
       SET title = ?, description = ?, pass_score = ?, updated_at = ?,
           status = CASE WHEN ? = 'publish' THEN 'PUBLISHED' ELSE status END,
           approved_by_user_id = CASE WHEN ? = 'publish' THEN ? ELSE approved_by_user_id END,
           approved_at = CASE WHEN ? = 'publish' THEN ? ELSE approved_at END
       WHERE id = ? AND company_id = ?`
    ).run(
      title,
      description,
      passScore,
      now,
      action,
      action,
      session.id,
      action,
      now,
      lessonId,
      session.companyId
    );

    // Replace steps
    db.prepare("DELETE FROM lesson_steps WHERE lesson_id = ? AND company_id = ?").run(
      lessonId,
      session.companyId
    );
    const insStep = db.prepare(
      `INSERT INTO lesson_steps (
        id, company_id, lesson_id, step_order, timestamp_label, title, instruction,
        is_unclear, unclear_note, is_safety_hygiene, safety_confirmed, safety_confirmed_by, safety_confirmed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    steps.forEach((s, idx) => {
      const confirmed = Number(s.is_safety_hygiene) === 1 && Number(s.safety_confirmed) === 1 ? 1 : 0;
      insStep.run(
        s.id || `st_${crypto.randomUUID().slice(0, 10)}`,
        session.companyId,
        lessonId,
        idx + 1,
        s.timestamp_label || "00:00",
        s.title,
        s.instruction,
        Number(s.is_unclear) === 1 ? 1 : 0,
        Number(s.is_unclear) === 1 ? s.unclear_note || "Yoxlama tələb olunur" : null,
        Number(s.is_safety_hygiene) === 1 ? 1 : 0,
        confirmed,
        confirmed ? session.id : null,
        confirmed ? now : null
      );
    });

    // Replace quiz
    db.prepare("DELETE FROM quiz_questions WHERE lesson_id = ? AND company_id = ?").run(
      lessonId,
      session.companyId
    );
    const insQuiz = db.prepare(
      `INSERT INTO quiz_questions (
        id, company_id, lesson_id, question_order, question, options_json, correct_index, is_safety_related
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    quiz.forEach((q, idx) => {
      insQuiz.run(
        q.id || `qz_${crypto.randomUUID().slice(0, 10)}`,
        session.companyId,
        lessonId,
        idx + 1,
        q.question,
        JSON.stringify(q.options || []),
        Number(q.correct_index || 0),
        Number(q.is_safety_related) === 1 ? 1 : 0
      );
    });

    return NextResponse.json({ ok: true, status: action === "publish" ? "PUBLISHED" : existing.status });
  } catch (err) {
    console.error("Review lesson error:", err);
    return NextResponse.json({ error: "Yadda saxlama zamanı xəta baş verdi" }, { status: 500 });
  }
}
