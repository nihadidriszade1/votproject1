"use client";

import React, { useState } from "react";
import { AlertCircle, CheckCircle2, Film, Sparkles, Upload, X } from "lucide-react";
import type { RoleRow } from "@/types/app";

interface VideoUploadModalProps {
  roles: RoleRow[];
  defaultPersonName: string;
  onClose: () => void;
  onCreated: (lessonId: string, aiError: string | null) => void;
}

export function VideoUploadModal({
  roles,
  defaultPersonName,
  onClose,
  onCreated,
}: VideoUploadModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [jobRoleId, setJobRoleId] = useState(roles[0]?.id || "");
  const [onboardingPhase, setOnboardingPhase] = useState<30 | 60 | 90>(30);
  const [consentPersonName, setConsentPersonName] = useState(defaultPersonName);
  const [consentGiven, setConsentGiven] = useState(false);
  const [manualNotes, setManualNotes] = useState("");
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!videoFile && !manualNotes.trim()) {
      setError("Video seçin və ya qeyd yazın.");
      return;
    }
    if (!consentGiven) {
      setError("Video çəkilən işçinin rəsmi razılığı olmadan yükləmə mümkün deyil.");
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const fd = new FormData();
      fd.append("title", title);
      fd.append("description", description);
      fd.append("jobRoleId", jobRoleId);
      fd.append("onboardingPhase", String(onboardingPhase));
      fd.append("consentGiven", String(consentGiven));
      fd.append("consentPersonName", consentPersonName);
      fd.append("manualNotes", manualNotes);
      if (videoFile) {
        fd.append("video", videoFile);
      }

      const res = await fetch("/api/lessons", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Yükləmə zamanı xəta baş verdi");
      } else {
        onCreated(data.lessonId, data.aiError ?? null);
      }
    } catch {
      setError("Şəbəkə xətası baş verdi");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-xl my-8 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2">
            <Film className="w-5 h-5 text-teal-700" />
            <div>
              <h2 className="font-bold text-slate-900 text-base">
                Yeni təlim videosu yüklə
              </h2>
              <p className="text-xs text-slate-500">
                AI səsi mətnə çevirib addım-addım təlimat və test hazırlayacaq (təsdiqinizdən əvvəl dərc olunmur)
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Təlimin adı *
            </label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Məs: Qrilin axşam təmizlənməsi və qaz vanasının bağlanması"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Vəzifə (Öyrənmə planı) *
              </label>
              <select
                value={jobRoleId}
                onChange={(e) => setJobRoleId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                required
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name_az}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Adaptasiya mərhələsi *
              </label>
              <select
                value={onboardingPhase}
                onChange={(e) => setOnboardingPhase(Number(e.target.value) as 30 | 60 | 90)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value={30}>İlk 30 gün (Əsas bacarıqlar)</option>
                <option value={60}>31–60 gün (İrəli səviyyə)</option>
                <option value={90}>61–90 gün (Tam müstəqillik)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Qısa video faylı (MP4 / MOV / WebM) — telefondan çəkilmiş
            </label>
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-teal-500 rounded-xl p-4 cursor-pointer bg-slate-50/60 transition">
              <Upload className="w-6 h-6 text-teal-700 mb-1" />
              <span className="text-xs font-medium text-slate-700">
                {videoFile ? videoFile.name : "Video seçin (və ya aşağıda qeyd yazın)"}
              </span>
              <span className="text-[11px] text-slate-400 mt-0.5">
                Tövsiyə olunan uzunluq: 1–3 dəqiqə
              </span>
              <input
                type="file"
                accept="video/*"
                className="hidden"
                onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Qısa izah / əlavə qeyd (istəyə bağlı)
            </label>
            <textarea
              rows={2}
              value={manualNotes}
              onChange={(e) => setManualNotes(e.target.value)}
              placeholder="Videoda danışılan əsas məqamları və ya xüsusi qeydləri yaza bilərsiniz..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          {/* Mandatory Employee Consent Box */}
          <div className="p-3.5 rounded-xl bg-teal-50/70 border border-teal-200 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-teal-900">
              <CheckCircle2 className="w-4 h-4 text-teal-700" />
              <span>Video çəkilən işçinin məcburi razılığı</span>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">
                Videoda çəkilən işçinin ad və soyadı *
              </label>
              <input
                value={consentPersonName}
                onChange={(e) => setConsentPersonName(e.target.value)}
                className="w-full px-3 py-1.5 text-sm bg-white border border-teal-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                required
              />
            </div>
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={consentGiven}
                onChange={(e) => setConsentGiven(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded accent-teal-700"
              />
              <span className="text-xs text-slate-700 leading-relaxed">
                Təsdiq edirəm ki, videoda çəkilən işçi bu görüntünün şirkət daxilində təlim məqsədilə istifadəsinə razılıq verib və istənilən vaxt videonun silinməsini tələb edə bilər.
              </span>
            </label>
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Ləğv et
            </button>
            <button
              type="submit"
              disabled={loading || !consentGiven}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              <span>{loading ? "AI emal edir..." : "Yüklə və AI ilə təlimat yarat"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
