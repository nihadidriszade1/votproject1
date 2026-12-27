import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { AiError, processLessonWithAI, type AiProcessingResult } from "@/lib/ai";

export async function POST(req: Request) {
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

  try {
    const formData = await req.formData();
    const title = String(formData.get("title") || "").trim();
    const description = String(formData.get("description") || "").trim();
    const jobRoleId = String(formData.get("jobRoleId") || "").trim();
    const onboardingPhase = Number(formData.get("onboardingPhase") || 30);
    const consentGiven = formData.get("consentGiven") === "true";
    const consentPersonName = String(formData.get("consentPersonName") || "").trim();
    const manualNotes = String(formData.get("manualNotes") || "").trim();
    const videoFile = formData.get("video") as File | null;

    if (!title || !jobRoleId) {
      return NextResponse.json(
        { error: "Dərs başlığı və vəzifə seçilməlidir" },
        { status: 400 }
      );
    }

    if (!consentGiven || !consentPersonName) {
      return NextResponse.json(
        {
          error:
            "Video çəkilən işçinin adı və rəsmi razılıq təsdiqi məcburidir!",
        },
        { status: 400 }
      );
    }

    const db = getDb();
    const role = db
      .prepare("SELECT id, name_az FROM roles WHERE id = ? AND company_id = ?")
      .get(jobRoleId, session.companyId) as { id: string; name_az: string } | undefined;

    if (!role) {
      return NextResponse.json({ error: "Vəzifə bu şirkətdə tapılmadı" }, { status: 404 });
    }

    let videoPath: string | null = null;
    if (videoFile && videoFile.size > 0) {
      const ext = path.extname(videoFile.name || ".mp4").toLowerCase() || ".mp4";
      const safeExt = [".mp4", ".webm", ".mov", ".m4v"].includes(ext) ? ext : ".mp4";
      const fileName = `${session.companyId}_${crypto.randomUUID()}${safeExt}`;
      const uploadDir = path.join(process.cwd(), "public", "uploads");
      fs.mkdirSync(uploadDir, { recursive: true });
      const buffer = Buffer.from(await videoFile.arrayBuffer());
      fs.writeFileSync(path.join(uploadDir, fileName), buffer);
      videoPath = `/uploads/${fileName}`;
    }

    // AI alınmasa, video itmir: dərs boş qaralama kimi saxlanır, uydurma addım yazılmır
    let aiResult: AiProcessingResult | null = null;
    let aiError: string | null = null;
    try {
      aiResult = await processLessonWithAI({
        title,
        description,
        roleName: role.name_az,
        videoPath,
        manualNotes,
      });
    } catch (err) {
      if (!(err instanceof AiError)) throw err;
      aiError = err.message;
    }

    const lessonId = `les_${crypto.randomUUID().slice(0, 10)}`;
    const now = new Date().toISOString();
    const validPhase = [30, 60, 90].includes(onboardingPhase) ? onboardingPhase : 30;

    // IMPORTANT: Status is 'AI_PROCESSED' or 'DRAFT' — never published without human trainer approval!
    db.prepare(
      `INSERT INTO lessons (
        id, company_id, job_role_id, onboarding_phase, title, description,
        author_user_id, author_name_snapshot, video_path, video_deleted,
        duration_seconds, consent_given, consent_person_name, consent_given_at,
        status, ai_provider, ai_error, transcript, pass_score, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 90, 1, ?, ?, ?, ?, ?, ?, 80, ?, ?)`
    ).run(
      lessonId,
      session.companyId,
      jobRoleId,
      validPhase,
      title,
      description,
      session.id,
      session.fullName,
      videoPath,
      consentPersonName,
      now,
      aiResult ? "AI_PROCESSED" : "DRAFT",
      aiResult?.provider ?? null,
      aiError,
      aiResult?.transcript ?? null,
      now,
      now
    );

    const insertStep = db.prepare(
      `INSERT INTO lesson_steps (
        id, company_id, lesson_id, step_order, timestamp_label, title, instruction,
        is_unclear, unclear_note, is_safety_hygiene, safety_confirmed
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
    );

    aiResult?.steps.forEach((st, idx) => {
      insertStep.run(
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

    const insertQuiz = db.prepare(
      `INSERT INTO quiz_questions (
        id, company_id, lesson_id, question_order, question, options_json, correct_index, is_safety_related
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );

    aiResult?.quiz.forEach((q, idx) => {
      insertQuiz.run(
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

    return NextResponse.json({
      ok: true,
      lessonId,
      provider: aiResult?.provider ?? null,
      aiError,
    });
  } catch (err) {
    console.error("Upload/AI error:", err);
    return NextResponse.json(
      { error: "Video yükləmə və AI emalı zamanı xəta baş verdi" },
      { status: 500 }
    );
  }
}
