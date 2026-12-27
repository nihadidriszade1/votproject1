import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { AiError, processLessonWithAI, type AiProcessingResult } from "@/lib/ai";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.systemRole === "EMPLOYEE") {
    return NextResponse.json(
      { error: "Yalnız Təlimçi və ya Admin video yükləyə bilər" },
      { status: 403 }
    );
  }

  const { id: lessonId } = await context.params;
  const db = getDb();

  const lesson = db
    .prepare(
      `SELECT l.id, l.title, l.description, l.video_path, r.name_az as role_name
       FROM lessons l
       JOIN roles r ON r.id = l.job_role_id
       WHERE l.id = ? AND l.company_id = ?`
    )
    .get(lessonId, session.companyId) as
    | {
        id: string;
        title: string;
        description: string;
        video_path: string | null;
        role_name: string;
      }
    | undefined;

  if (!lesson) {
    return NextResponse.json({ error: "Təlimat tapılmadı" }, { status: 404 });
  }

  try {
    const formData = await req.formData();
    const videoFile = formData.get("video") as File | null;
    const consentPersonName = String(
      formData.get("consentPersonName") || session.fullName
    ).trim();
    const consentGiven = formData.get("consentGiven") === "true";
    const reprocessWithAi = formData.get("reprocessWithAi") === "true";

    if (!videoFile || videoFile.size === 0) {
      return NextResponse.json({ error: "Video faylı seçilməlidir" }, { status: 400 });
    }
    if (!consentGiven || !consentPersonName) {
      return NextResponse.json(
        { error: "Video çəkilən işçinin adı və razılığı məcburidir" },
        { status: 400 }
      );
    }

    // Remove old video file if one existed
    if (lesson.video_path) {
      const oldAbs = path.join(process.cwd(), "public", lesson.video_path.replace(/^\//, ""));
      if (fs.existsSync(oldAbs)) {
        try {
          fs.unlinkSync(oldAbs);
        } catch {
          // ignore
        }
      }
    }

    const ext = path.extname(videoFile.name || ".mp4").toLowerCase() || ".mp4";
    const safeExt = [".mp4", ".webm", ".mov", ".m4v"].includes(ext) ? ext : ".mp4";
    const fileName = `${session.companyId}_${crypto.randomUUID()}${safeExt}`;
    const uploadDir = path.join(process.cwd(), "public", "uploads");
    fs.mkdirSync(uploadDir, { recursive: true });
    const buffer = Buffer.from(await videoFile.arrayBuffer());
    fs.writeFileSync(path.join(uploadDir, fileName), buffer);
    const newVideoPath = `/uploads/${fileName}`;
    const now = new Date().toISOString();

    db.prepare(
      `UPDATE lessons
       SET video_path = ?, video_deleted = 0, video_deleted_at = NULL, video_deleted_reason = NULL,
           consent_given = 1, consent_person_name = ?, consent_given_at = ?, updated_at = ?
       WHERE id = ? AND company_id = ?`
    ).run(newVideoPath, consentPersonName, now, now, lessonId, session.companyId);

    let aiProvider: string | null = null;
    let aiError: string | null = null;
    let aiResult: AiProcessingResult | null = null;
    if (reprocessWithAi) {
      try {
        aiResult = await processLessonWithAI({
          title: lesson.title,
          description: lesson.description,
          roleName: lesson.role_name,
          videoPath: newVideoPath,
        });
      } catch (err) {
        if (!(err instanceof AiError)) throw err;
        // Əvvəlki addımlar və test olduğu kimi qalır
        aiError = err.message;
        db.prepare("UPDATE lessons SET ai_error = ? WHERE id = ? AND company_id = ?").run(
          aiError,
          lessonId,
          session.companyId
        );
      }
    }

    if (aiResult) {
      aiProvider = aiResult.provider;

      db.prepare(
        `UPDATE lessons
         SET status = 'AI_PROCESSED', ai_provider = ?, ai_error = NULL, transcript = ?, updated_at = ?
         WHERE id = ? AND company_id = ?`
      ).run(aiResult.provider, aiResult.transcript, now, lessonId, session.companyId);

      db.prepare("DELETE FROM lesson_steps WHERE lesson_id = ? AND company_id = ?").run(
        lessonId,
        session.companyId
      );
      const insStep = db.prepare(
        `INSERT INTO lesson_steps (
          id, company_id, lesson_id, step_order, timestamp_label, title, instruction,
          is_unclear, unclear_note, is_safety_hygiene, safety_confirmed
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
      );
      aiResult.steps.forEach((st, idx) => {
        insStep.run(
          `st_${crypto.randomUUID().slice(0, 10)}`,
          session.companyId,
          lessonId,
          idx + 1,
          st.timestampLabel || "00:00",
          st.title,
          st.instruction,
          st.isUnclear ? 1 : 0,
          st.unclearNote || null,
          st.isSafetyHygiene ? 1 : 0
        );
      });

      db.prepare("DELETE FROM quiz_questions WHERE lesson_id = ? AND company_id = ?").run(
        lessonId,
        session.companyId
      );
      const insQuiz = db.prepare(
        `INSERT INTO quiz_questions (
          id, company_id, lesson_id, question_order, question, options_json, correct_index, is_safety_related
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      );
      aiResult.quiz.forEach((q, idx) => {
        insQuiz.run(
          `qz_${crypto.randomUUID().slice(0, 10)}`,
          session.companyId,
          lessonId,
          idx + 1,
          q.question,
          JSON.stringify(q.options),
          q.correctIndex,
          q.isSafetyRelated ? 1 : 0
        );
      });
    }

    return NextResponse.json({
      ok: true,
      videoPath: newVideoPath,
      reprocessed: aiResult !== null,
      provider: aiProvider,
      aiError,
    });
  } catch (err) {
    console.error("Upload video on lesson error:", err);
    return NextResponse.json({ error: "Video yüklənərkən xəta baş verdi" }, { status: 500 });
  }
}
