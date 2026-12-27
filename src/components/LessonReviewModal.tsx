"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  VideoOff,
  X,
} from "lucide-react";
import type { LessonRow, LessonStep, QuizQuestion } from "@/types/app";

interface LessonReviewModalProps {
  lesson: LessonRow;
  onClose: () => void;
  onSaved: () => void;
}

export function LessonReviewModal({ lesson, onClose, onSaved }: LessonReviewModalProps) {
  const [title, setTitle] = useState(lesson.title);
  const [description, setDescription] = useState(lesson.description);
  const [passScore, setPassScore] = useState(lesson.pass_score);
  const [steps, setSteps] = useState<LessonStep[]>(lesson.steps);
  const [quiz, setQuiz] = useState<QuizQuestion[]>(lesson.quiz);
  const [saving, setSaving] = useState(false);
  const [deletingVideo, setDeletingVideo] = useState(false);
  const [deletingLesson, setDeletingLesson] = useState(false);
  const [showVideoUploader, setShowVideoUploader] = useState(false);
  const [newVideoFile, setNewVideoFile] = useState<File | null>(null);
  const [newConsentName, setNewConsentName] = useState(lesson.consent_person_name);
  const [newConsentGiven, setNewConsentGiven] = useState(true);
  const [reprocessWithAi, setReprocessWithAi] = useState(true);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const unresolvedUnclearCount = steps.filter((s) => Number(s.is_unclear) === 1).length;
  const unconfirmedSafetyCount = steps.filter(
    (s) => Number(s.is_safety_hygiene) === 1 && Number(s.safety_confirmed) !== 1
  ).length;
  const hasBlankQuiz = quiz.some((q) => !q.question.trim() || q.options.some((o) => !o.trim()));
  const publishBlockers = [
    steps.length === 0 && "ən azı 1 addım yazın",
    quiz.length === 0 && "ən azı 1 test sualı yazın",
    hasBlankQuiz && "test suallarını və cavablarını tam doldurun",
    unresolvedUnclearCount > 0 && `${unresolvedUnclearCount} aydın olmayan hissəni yoxlayın`,
    unconfirmedSafetyCount > 0 &&
      `${unconfirmedSafetyCount} təhlükəsizlik/gigiyena addımını ayrıca təsdiqləyin`,
  ].filter(Boolean);
  const canPublish = publishBlockers.length === 0;
  // Köhnə versiya AI işləməyəndə hamıya eyni hazır mətni yazırdı
  const isOldDemoText = lesson.ai_provider?.startsWith("demo-az-stt") ?? false;

  function updateStep(index: number, patch: Partial<LessonStep>) {
    setSteps((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  }

  function addStep() {
    setSteps((prev) => [
      ...prev,
      {
        id: "",
        lesson_id: lesson.id,
        step_order: prev.length + 1,
        timestamp_label: "00:00",
        title: "Yeni addım",
        instruction: "",
        is_unclear: 0,
        unclear_note: null,
        is_safety_hygiene: 0,
        safety_confirmed: 0,
        safety_confirmed_by: null,
        safety_confirmed_at: null,
      },
    ]);
  }

  function removeStep(index: number) {
    setSteps((prev) => prev.filter((_, i) => i !== index));
  }

  function updateQuiz(index: number, patch: Partial<QuizQuestion>) {
    setQuiz((prev) => prev.map((q, i) => (i === index ? { ...q, ...patch } : q)));
  }

  function addQuestion() {
    setQuiz((prev) => [
      ...prev,
      {
        id: "",
        lesson_id: lesson.id,
        question_order: prev.length + 1,
        question: "",
        options: ["", "", "", ""],
        correct_index: 0,
        is_safety_related: 0,
      },
    ]);
  }

  async function handleSave(action: "save" | "publish") {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/lessons/${lesson.id}/review`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          title,
          description,
          pass_score: passScore,
          steps,
          quiz,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Xəta baş verdi");
      } else {
        onSaved();
      }
    } catch {
      setError("Şəbəkə xətası baş verdi");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteVideo() {
    if (
      !confirm(
        "Video faylını silmək istədiyinizə əminsiniz? Video tam silinəcək, amma yazılı təlimat və test şirkətin bazasında qalacaq."
      )
    ) {
      return;
    }
    setDeletingVideo(true);
    try {
      const res = await fetch(`/api/lessons/${lesson.id}/delete-video`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason: "Video çəkilən işçinin razılığı geri götürüldü — video silindi, təlimat saxlanıldı",
        }),
      });
      if (res.ok) {
        onSaved();
      }
    } finally {
      setDeletingVideo(false);
    }
  }

  async function handleUploadNewVideo(e: React.FormEvent) {
    e.preventDefault();
    if (!newVideoFile) {
      setError("Zəhmət olmasa video faylı seçin.");
      return;
    }
    if (!newConsentGiven || !newConsentName.trim()) {
      setError("Video çəkilən işçinin adı və razılığı məcburidir.");
      return;
    }
    setUploadingVideo(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("video", newVideoFile);
      fd.append("consentPersonName", newConsentName.trim());
      fd.append("consentGiven", "true");
      fd.append("reprocessWithAi", String(reprocessWithAi));

      const res = await fetch(`/api/lessons/${lesson.id}/upload-video`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Video yüklənmədi");
      } else {
        setShowVideoUploader(false);
        setNewVideoFile(null);
        onSaved();
      }
    } catch {
      setError("Şəbəkə xətası baş verdi");
    } finally {
      setUploadingVideo(false);
    }
  }

  async function handleDeleteLesson() {
    if (
      !confirm(
        "Bu təlimatı (video, addımlar və test daxil olmaqla) tamamilə silmək istədiyinizə əminsiniz?"
      )
    ) {
      return;
    }
    setDeletingLesson(true);
    try {
      const res = await fetch(`/api/lessons/${lesson.id}`, { method: "DELETE" });
      if (res.ok) {
        onSaved();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Təlimat silinmədi");
      }
    } finally {
      setDeletingLesson(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-start justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl my-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50">
          <div>
            <div className="flex items-center gap-2">
              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                  lesson.status === "PUBLISHED"
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {lesson.status === "PUBLISHED" ? "Dərc olunub" : "Təlimçi yoxlaması gözləyir"}
              </span>
              <span className="text-xs text-slate-500">
                AI: {lesson.ai_provider || "istifadə olunmayıb"}
              </span>
            </div>
            <h2 className="font-bold text-slate-900 text-lg mt-1">
              Təlimatı yoxla və təsdiq et
            </h2>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-slate-200 text-slate-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-6 max-h-[75vh] overflow-y-auto">
          {(lesson.ai_error || isOldDemoText) && (
            <div className="p-3.5 rounded-xl border border-red-200 bg-red-50 text-xs text-red-800 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">
                  {isOldDemoText
                    ? "Bu mətn videodan çıxarılmayıb, hazır nümunədir"
                    : "AI bu video üçün təlimat hazırlamadı"}
                </div>
                <div className="mt-0.5">
                  {lesson.ai_error}{" "}
                  {steps.length > 0 && !isOldDemoText && "Aşağıdakı addımlar əvvəlki versiyadandır. "}
                  Videonu yenidən yükləyin və ya addımları özünüz yazın.
                </div>
              </div>
            </div>
          )}

          {/* Video & Consent Status */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs font-bold text-slate-700 mb-2">Video və Razılıq Qeydi</div>
              {lesson.video_deleted === 1 ? (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                  <VideoOff className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">Video müəllif tələbi ilə silinib</div>
                    <div className="text-[11px] mt-0.5">{lesson.video_deleted_reason}</div>
                  </div>
                </div>
              ) : lesson.video_path ? (
                <video
                  src={lesson.video_path}
                  controls
                  className="w-full rounded-lg bg-black max-h-44"
                />
              ) : (
                <div className="p-4 rounded-lg bg-slate-900 text-slate-300 text-xs text-center">
                  Demo video nümunəsi ({lesson.duration_seconds} san) · Razılıq verən:{" "}
                  <strong className="text-white">{lesson.consent_person_name}</strong>
                </div>
              )}

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                <span>
                  Razılıq: <strong>{lesson.consent_person_name}</strong> (Təsdiqlənib)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowVideoUploader((v) => !v)}
                    className="px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 font-semibold flex items-center gap-1 border border-teal-200"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{lesson.video_path ? "Videonu dəyiş" : "Video yüklə"}</span>
                  </button>
                  {lesson.video_deleted === 0 && (
                    <button
                      type="button"
                      disabled={deletingVideo}
                      onClick={handleDeleteVideo}
                      className="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 font-semibold flex items-center gap-1 border border-red-200"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{deletingVideo ? "Silinir..." : "Videonu sil"}</span>
                    </button>
                  )}
                </div>
              </div>

              {showVideoUploader && (
                <form
                  onSubmit={handleUploadNewVideo}
                  className="mt-3 p-3 rounded-xl bg-white border border-teal-200 space-y-2.5"
                >
                  <div className="text-xs font-bold text-teal-900">
                    Yeni video yüklə (MP4 / MOV / WebM)
                  </div>
                  <input
                    type="file"
                    accept="video/*"
                    onChange={(e) => setNewVideoFile(e.target.files?.[0] || null)}
                    className="block w-full text-xs text-slate-600 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:bg-teal-50 file:text-teal-800 file:font-semibold"
                    required
                  />
                  <input
                    value={newConsentName}
                    onChange={(e) => setNewConsentName(e.target.value)}
                    placeholder="Video çəkilən işçinin adı"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                    required
                  />
                  <label className="flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newConsentGiven}
                      onChange={(e) => setNewConsentGiven(e.target.checked)}
                      className="accent-teal-700"
                    />
                    <span>İşçinin video çəkiliş razılığı alınıb</span>
                  </label>
                  <label className="flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={reprocessWithAi}
                      onChange={(e) => setReprocessWithAi(e.target.checked)}
                      className="accent-teal-700"
                    />
                    <span>Yeni videonu Gemini AI ilə yenidən analiz et</span>
                  </label>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowVideoUploader(false)}
                      className="px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
                    >
                      Ləğv et
                    </button>
                    <button
                      type="submit"
                      disabled={uploadingVideo || !newVideoFile || !newConsentGiven}
                      className="px-3 py-1 text-xs font-bold bg-teal-700 hover:bg-teal-800 text-white rounded-lg disabled:opacity-50"
                    >
                      {uploadingVideo ? "Yüklənir..." : "Videonu yüklə"}
                    </button>
                  </div>
                </form>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-2">
                <Sparkles className="w-3.5 h-3.5 text-teal-700" />
                <span>AI Nitq → Mətn Transkripti</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed bg-white p-3 rounded-lg border border-slate-200 max-h-40 overflow-y-auto">
                {lesson.transcript || "Transkript yoxdur."}
              </p>
            </div>
          </div>

          {/* Basic Info */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Başlıq</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Keçid balı (%)
              </label>
              <input
                type="number"
                min={50}
                max={100}
                value={passScore}
                onChange={(e) => setPassScore(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          {/* Gate Status Banner */}
          <div
            className={`p-3.5 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
              canPublish
                ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                : "bg-amber-50 border-amber-200 text-amber-900"
            }`}
          >
            <div className="font-medium">
              {canPublish ? (
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  Bütün aydın olmayan hissələr və təhlükəsizlik/gigiyena addımları təsdiqlənib. Dərc edə bilərsiniz!
                </span>
              ) : (
                <span className="flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-700" />
                  Dərc etməzdən əvvəl:{" "}
                  <strong>{publishBlockers.join(" · ")}</strong>
                </span>
              )}
            </div>
          </div>

          {/* Steps Editor */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-slate-900 text-sm">
                Addım-addım təlimat ({steps.length} addım)
              </h3>
              <button
                type="button"
                onClick={addStep}
                className="flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900"
              >
                <Plus className="w-4 h-4" />
                <span>Addım əlavə et</span>
              </button>
            </div>

            <div className="space-y-3">
              {steps.map((step, idx) => (
                <div
                  key={idx}
                  className={`p-4 rounded-xl border ${
                    step.is_unclear === 1
                      ? "border-amber-300 bg-amber-50/50"
                      : step.is_safety_hygiene === 1
                      ? "border-rose-200 bg-rose-50/30"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-xs font-bold flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <input
                        value={step.timestamp_label}
                        onChange={(e) => updateStep(idx, { timestamp_label: e.target.value })}
                        className="w-16 px-2 py-0.5 text-xs font-mono border border-slate-200 rounded bg-white"
                      />
                      {step.is_unclear === 1 && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-200 text-amber-900 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          AYDIN DEYİL — Uydurma edilmədi
                        </span>
                      )}
                      {step.is_safety_hygiene === 1 && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 flex items-center gap-1">
                          <ShieldAlert className="w-3 h-3" />
                          Təhlükəsizlik / Gigiyena
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={step.is_safety_hygiene === 1}
                          onChange={(e) =>
                            updateStep(idx, {
                              is_safety_hygiene: e.target.checked ? 1 : 0,
                              safety_confirmed: e.target.checked ? step.safety_confirmed : 0,
                            })
                          }
                        />
                        <span>Təhlükəsizlik addımı</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => removeStep(idx)}
                        className="text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {step.is_unclear === 1 && (
                    <div className="mb-2.5 p-2.5 rounded-lg bg-amber-100/80 text-xs text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <span>{step.unclear_note || "Səs-küy səbəbindən bu hissəni təlimçi yoxlamalıdır."}</span>
                      <button
                        type="button"
                        onClick={() => updateStep(idx, { is_unclear: 0, unclear_note: null })}
                        className="px-3 py-1 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-semibold shrink-0"
                      >
                        Yoxladım, dəqiqləşdirdim
                      </button>
                    </div>
                  )}

                  <div className="space-y-2">
                    <input
                      value={step.title}
                      onChange={(e) => updateStep(idx, { title: e.target.value })}
                      className="w-full px-3 py-1.5 text-sm font-semibold border border-slate-200 rounded-lg bg-white"
                      placeholder="Addım başlığı"
                    />
                    <textarea
                      rows={2}
                      value={step.instruction}
                      onChange={(e) => updateStep(idx, { instruction: e.target.value })}
                      className="w-full px-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white"
                      placeholder="Addımın dəqiq izahı"
                    />
                  </div>

                  {step.is_safety_hygiene === 1 && (
                    <label className="mt-2.5 flex items-center gap-2 p-2.5 rounded-lg bg-white border border-rose-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={step.safety_confirmed === 1}
                        onChange={(e) =>
                          updateStep(idx, { safety_confirmed: e.target.checked ? 1 : 0 })
                        }
                        className="w-4 h-4 accent-rose-600"
                      />
                      <span className="text-xs font-semibold text-rose-900">
                        Bu təhlükəsizlik / gigiyena addımını şəxsən yoxladım və doğruluğunu təsdiq edirəm (Məcburi)
                      </span>
                    </label>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Quiz Editor */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-slate-900 text-sm">Test sualları ({quiz.length} sual)</h3>
              <button
                type="button"
                onClick={addQuestion}
                className="flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900"
              >
                <Plus className="w-4 h-4" />
                <span>Sual əlavə et</span>
              </button>
            </div>
            <div className="space-y-3">
              {quiz.map((q, qIdx) => (
                <div key={qIdx} className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2">
                  <input
                    value={q.question}
                    onChange={(e) => updateQuiz(qIdx, { question: e.target.value })}
                    placeholder="Sual"
                    className="w-full px-3 py-1.5 text-sm font-semibold border border-slate-200 rounded-lg bg-white"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt, oIdx) => (
                      <div key={oIdx} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={`quiz_correct_${qIdx}`}
                          checked={q.correct_index === oIdx}
                          onChange={() => updateQuiz(qIdx, { correct_index: oIdx })}
                          className="accent-teal-700"
                        />
                        <input
                          value={opt}
                          placeholder={`Cavab ${oIdx + 1}`}
                          onChange={(e) => {
                            const next = [...q.options];
                            next[oIdx] = e.target.value;
                            updateQuiz(qIdx, { options: next });
                          }}
                          className={`w-full px-2.5 py-1 text-xs border rounded-lg bg-white ${
                            q.correct_index === oIdx
                              ? "border-teal-500 ring-1 ring-teal-200 font-medium"
                              : "border-slate-200"
                          }`}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-t border-slate-200 bg-slate-50">
          <button
            type="button"
            disabled={deletingLesson}
            onClick={handleDeleteLesson}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-red-700 hover:bg-red-50 border border-red-200"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{deletingLesson ? "Silinir..." : "Təlimatı tam sil"}</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave("save")}
              className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-sm font-semibold"
            >
              Qaralama saxla
            </button>
            <button
              type="button"
              disabled={saving || !canPublish}
              onClick={() => handleSave("publish")}
              className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold disabled:opacity-40 transition"
            >
              {saving ? "Yadda saxlanır..." : "Təsdiqlə və Dərc et"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
