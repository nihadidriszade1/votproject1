"use client";

import React, { useState } from "react";
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  PlayCircle,
  ShieldAlert,
  VideoOff,
} from "lucide-react";
import type { BootstrapData, LessonRow } from "@/types/app";
import { type Lang, t } from "@/lib/i18n";

interface EmployeeViewProps {
  data: BootstrapData;
  lang: Lang;
  onRefresh: () => void;
}

export function EmployeeView({ data, lang, onRefresh }: EmployeeViewProps) {
  const tr = t(lang);
  const me = data.users.find((u) => u.id === data.session.id);
  const [activeLesson, setActiveLesson] = useState<LessonRow | null>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [quizResult, setQuizResult] = useState<{
    score: number;
    passed: boolean;
    correctCount: number;
    total: number;
    passScore: number;
  } | null>(null);

  // Published lessons for the employee's job role (or all published if no role assigned)
  const myLessons = data.lessons.filter(
    (l) =>
      l.status === "PUBLISHED" &&
      (!data.session.jobRoleId || l.job_role_id === data.session.jobRoleId)
  );

  const progressMap = new Map(
    data.progress
      .filter((p) => p.user_id === data.session.id)
      .map((p) => [p.lesson_id, p])
  );

  const completedCount = myLessons.filter((l) => {
    const p = progressMap.get(l.id);
    return p && (p.quiz_passed === 1 || p.practical_confirmed === 1);
  }).length;

  const pct = myLessons.length > 0 ? Math.round((completedCount / myLessons.length) * 100) : 0;

  async function handleSubmitQuiz() {
    if (!activeLesson) return;
    setSubmitting(true);
    try {
      const ordered = activeLesson.quiz.map((_, i) => answers[i] ?? -1);
      const res = await fetch("/api/progress/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lessonId: activeLesson.id,
          answers: ordered,
          videoWatched: true,
        }),
      });
      const result = await res.json();
      if (res.ok) {
        setQuizResult(result);
        onRefresh();
      }
    } finally {
      setSubmitting(false);
    }
  }

  // Lesson Detail & Quiz Player (Mobile-first)
  if (activeLesson) {
    const prog = progressMap.get(activeLesson.id);
    const allAnswered = activeLesson.quiz.every((_, idx) => answers[idx] !== undefined);

    return (
      <div className="max-w-2xl mx-auto pb-12">
        <button
          onClick={() => {
            setActiveLesson(null);
            setAnswers({});
            setQuizResult(null);
          }}
          className="flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:text-teal-900 mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{lang === "az" ? "Öyrənmə planıma qayıt" : "Назад к плану обучения"}</span>
        </button>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {/* Video or Visual SOP Header */}
          <div className="bg-slate-900 text-white p-5">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-teal-600 text-white">
                {activeLesson.job_role_name} · İlk {activeLesson.onboarding_phase} gün
              </span>
              {prog?.practical_confirmed === 1 ? (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500 text-white">
                  {tr.status.CERTIFIED}
                </span>
              ) : prog?.quiz_passed === 1 ? (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500 text-white">
                  {tr.status.THEORY_PASSED}
                </span>
              ) : null}
            </div>
            <h1 className="text-lg sm:text-xl font-bold">{activeLesson.title}</h1>
            <p className="text-xs text-slate-300 mt-1">{activeLesson.description}</p>

            {activeLesson.video_deleted === 1 ? (
              <div className="mt-4 p-3 rounded-xl bg-amber-500/20 border border-amber-400/40 text-xs text-amber-100 flex items-center gap-2">
                <VideoOff className="w-4 h-4 shrink-0" />
                <span>{tr.badges.videoDeleted}</span>
              </div>
            ) : activeLesson.video_path ? (
              <video
                src={activeLesson.video_path}
                controls
                className="mt-4 w-full rounded-xl bg-black max-h-64"
              />
            ) : (
              <div className="mt-4 p-4 rounded-xl bg-slate-800 border border-slate-700 flex items-center gap-3">
                <PlayCircle className="w-10 h-10 text-teal-400 shrink-0" />
                <div>
                  <div className="text-sm font-semibold">
                    Təlim videosu ({activeLesson.duration_seconds} saniyə)
                  </div>
                  <div className="text-xs text-slate-400">
                    Təlimçi: {activeLesson.author_name_snapshot} · Təsdiqlənmiş standart təlimat
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Step-by-step Instructions */}
          <div className="p-5 space-y-4">
            <h2 className="font-bold text-slate-900 text-base flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-teal-700" />
              <span>{lang === "az" ? "Addım-addım təlimat" : "Пошаговая инструкция"}</span>
            </h2>

            <div className="space-y-3">
              {activeLesson.steps.map((step, idx) => (
                <div
                  key={step.id}
                  className={`p-4 rounded-xl border ${
                    step.is_safety_hygiene === 1
                      ? "border-rose-200 bg-rose-50/50"
                      : "border-slate-200 bg-slate-50/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-teal-700 text-white text-xs font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <h3 className="font-bold text-sm text-slate-900">{step.title}</h3>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">{step.timestamp_label}</span>
                  </div>
                  <p className="text-sm text-slate-700 pl-8 leading-relaxed">{step.instruction}</p>
                  {step.is_safety_hygiene === 1 && (
                    <div className="mt-2 ml-8 inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>{tr.badges.safety} (Təlimçi tərəfindən təsdiqlənib)</span>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Interactive Quiz */}
            <div className="pt-4 border-t border-slate-200 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-slate-900 text-base">
                  {lang === "az" ? "Bilik yoxlama testi" : "Тест для проверки знаний"}
                </h2>
                <span className="text-xs text-slate-500">
                  Keçid balı: <strong>{activeLesson.pass_score}%</strong>
                </span>
              </div>

              {quizResult && (
                <div
                  className={`p-4 rounded-xl border ${
                    quizResult.passed
                      ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                      : "bg-red-50 border-red-200 text-red-900"
                  }`}
                >
                  <div className="font-bold text-base flex items-center gap-2">
                    {quizResult.passed ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    ) : (
                      <ShieldAlert className="w-5 h-5 text-red-600" />
                    )}
                    <span>
                      Nəticə: {quizResult.score}% ({quizResult.correctCount}/{quizResult.total} düzgün)
                    </span>
                  </div>
                  <p className="text-xs mt-1">
                    {quizResult.passed
                      ? "Təbriklər! Nəzəri hissədən keçdiniz. Təlimçi yerində praktiki təsdiqlədikdən sonra bu bacarıq 'Müstəqil işləyə bilər' statusu alacaq."
                      : `Keçid balı ${quizResult.passScore}%-dir. Təlimatı yenidən oxuyub cəhd edin.`}
                  </p>
                </div>
              )}

              <div className="space-y-4">
                {activeLesson.quiz.map((q, qIdx) => (
                  <div key={q.id} className="p-4 rounded-xl border border-slate-200 bg-white space-y-2.5">
                    <div className="font-semibold text-sm text-slate-900">
                      {qIdx + 1}. {q.question}
                    </div>
                    <div className="space-y-2">
                      {q.options.map((opt, oIdx) => {
                        const selected = answers[qIdx] === oIdx;
                        return (
                          <button
                            key={oIdx}
                            type="button"
                            onClick={() => setAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))}
                            className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-sm transition ${
                              selected
                                ? "border-teal-600 bg-teal-50 text-teal-900 font-semibold"
                                : "border-slate-200 hover:bg-slate-50 text-slate-700"
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                disabled={submitting || !allAnswered}
                onClick={handleSubmitQuiz}
                className="w-full py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-sm transition disabled:opacity-40"
              >
                {submitting ? "Yoxlanılır..." : tr.actions.submitQuiz}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Mobile-First Home: 30/60/90 Learning Plan
  const phases: Array<30 | 60 | 90> = [30, 60, 90];

  return (
    <div className="max-w-2xl mx-auto space-y-5 pb-12">
      {/* Welcome Hero Card */}
      <div className="rounded-2xl bg-gradient-to-br from-teal-700 to-teal-900 text-white p-5 shadow-md">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-xs font-semibold text-teal-200 uppercase tracking-wider">
              {data.session.jobRoleName || "Yeni işçi"} · {data.company.name}
            </span>
            <h1 className="text-xl font-bold mt-1">Salam, {data.session.fullName}!</h1>
            <p className="text-xs text-teal-100 mt-1 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>
                İşə başlama: {me?.daysSinceStart || 1}-ci gün (İlk {me?.currentPhase || 30} gün mərhələsi)
              </span>
            </p>
          </div>
          <div className="bg-white/15 rounded-xl px-3 py-2 text-center shrink-0">
            <div className="text-xl font-extrabold">{pct}%</div>
            <div className="text-[10px] text-teal-100">Tamamlandı</div>
          </div>
        </div>

        <div className="mt-4 w-full bg-teal-950/50 rounded-full h-2.5 overflow-hidden">
          <div
            className="bg-emerald-400 h-full rounded-full transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Lessons grouped by 30 / 60 / 90 days */}
      {phases.map((phase) => {
        const phaseLessons = myLessons.filter((l) => l.onboarding_phase === phase);
        if (phaseLessons.length === 0) return null;

        return (
          <div key={phase} className="space-y-2.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">
              {phase === 30
                ? "İlk 30 gün — Əsas standartlar"
                : phase === 60
                ? "31–60 gün — İrəli bacarıqlar"
                : "61–90 gün — Müstəqil iş"}
            </h2>

            <div className="space-y-2.5">
              {phaseLessons.map((lesson) => {
                const prog = progressMap.get(lesson.id);
                const statusBadge =
                  prog?.practical_confirmed === 1
                    ? { label: tr.status.CERTIFIED, cls: "bg-emerald-100 text-emerald-800" }
                    : prog?.quiz_passed === 1
                    ? { label: tr.status.THEORY_PASSED, cls: "bg-amber-100 text-amber-800" }
                    : { label: tr.status.NOT_STARTED, cls: "bg-slate-100 text-slate-600" };

                return (
                  <button
                    key={lesson.id}
                    onClick={() => {
                      setActiveLesson(lesson);
                      setAnswers({});
                      setQuizResult(null);
                    }}
                    className="w-full text-left bg-white rounded-2xl border border-slate-200 hover:border-teal-500 p-4 shadow-xs transition flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${statusBadge.cls}`}>
                          {statusBadge.label}
                        </span>
                        {lesson.safetyTotal > 0 && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700">
                            Gigiyena/Təhlükəsizlik
                          </span>
                        )}
                      </div>
                      <h3 className="font-bold text-sm text-slate-900">{lesson.title}</h3>
                      <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                        {lesson.steps.length} addım · {lesson.quiz.length} test sualı
                        {prog?.best_score ? ` · Ən yaxşı nəticə: ${prog.best_score}%` : ""}
                      </p>
                    </div>
                    {prog?.practical_confirmed === 1 ? (
                      <Award className="w-7 h-7 text-emerald-600 shrink-0" />
                    ) : (
                      <PlayCircle className="w-7 h-7 text-teal-700 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
