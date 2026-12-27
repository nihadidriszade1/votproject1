"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Award,
  BookOpen,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  Grid3X3,
  LayoutDashboard,
  LogOut,
  Plus,
  QrCode,
  ShieldCheck,
  Trash2,
  TrendingDown,
  Upload,
  UserMinus,
  UserPlus,
  Users,
  VideoOff,
} from "lucide-react";
import type { BootstrapData, DemoUser, LessonRow } from "@/types/app";
import { type Lang, t } from "@/lib/i18n";
import { EmployeeView } from "./EmployeeView";
import { VideoUploadModal } from "./VideoUploadModal";
import { LessonReviewModal } from "./LessonReviewModal";

interface AdminTrainerAppProps {
  data: BootstrapData;
  demoUsers: DemoUser[];
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  onRefresh: () => void;
  onLogout: () => void;
  onSwitchDemoUser: (userId: string) => void;
}

type TabKey = "dashboard" | "matrix" | "onboarding" | "lessons" | "qr";

export function AdminTrainerApp({
  data,
  demoUsers,
  lang,
  onLangChange,
  onRefresh,
  onLogout,
  onSwitchDemoUser,
}: AdminTrainerAppProps) {
  const tr = t(lang);
  const isEmployee = data.session.systemRole === "EMPLOYEE";
  const isAdmin = data.session.systemRole === "ADMIN";

  const [tab, setTab] = useState<TabKey>("dashboard");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [showUpload, setShowUpload] = useState(false);
  const [reviewLesson, setReviewLesson] = useState<LessonRow | null>(null);

  // Add employee state
  const [showAddUser, setShowAddUser] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("+99450");
  const [newPin, setNewPin] = useState("1234");
  const [newRole, setNewRole] = useState(data.roles[0]?.id || "");
  const [addingUser, setAddingUser] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  async function handleQuickDeleteVideo(lessonId: string) {
    if (
      !confirm(
        "Bu təlimatın video faylını silmək istəyirsiniz? Video silinəcək, amma yazılı təlimat və test şirkətin bazasında qalacaq."
      )
    ) {
      return;
    }
    const res = await fetch(`/api/lessons/${lessonId}/delete-video`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reason: "Video silindi — yazılı təlimat şirkət bazasında qorunur",
      }),
    });
    if (res.ok) {
      showToast("Video faylı silindi — yazılı təlimat bazada saxlanıldı.");
      onRefresh();
    }
  }

  async function handleQuickDeleteLesson(lessonId: string, title: string) {
    if (
      !confirm(`"${title}" təlimatını tamamilə silmək istədiyinizə əminsiniz?`)
    ) {
      return;
    }
    const res = await fetch(`/api/lessons/${lessonId}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Təlimat tamamilə silindi.");
      onRefresh();
    }
  }

  async function handleConfirmPractical(userId: string, lessonId: string) {
    const res = await fetch("/api/progress/practical", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, lessonId }),
    });
    if (res.ok) {
      showToast("Praktiki bacarıq təsdiqləndi — işçi müstəqil işləyə bilər!");
      onRefresh();
    }
  }

  async function handleToggleUserStatus(userId: string, currentStatus: "ACTIVE" | "DEPARTED") {
    const next = currentStatus === "ACTIVE" ? "DEPARTED" : "ACTIVE";
    const res = await fetch("/api/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, status: next }),
    });
    if (res.ok) {
      showToast(
        next === "DEPARTED"
          ? "İşçi 'İşdən ayrılıb' kimi qeyd edildi. Onun hazırladığı təlimatlar şirkət bazasında qorunur!"
          : "İşçi yenidən aktiv edildi."
      );
      onRefresh();
    }
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setAddingUser(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: newName,
          phone: newPhone,
          pin: newPin,
          systemRole: "EMPLOYEE",
          jobRoleId: newRole,
        }),
      });
      const result = await res.json();
      if (res.ok) {
        setShowAddUser(false);
        setNewName("");
        setNewPhone("+99450");
        showToast(`Yeni işçi əlavə edildi! Giriş PIN: ${result.pin}`);
        onRefresh();
      } else {
        showToast(result.error || "Xəta baş verdi");
      }
    } finally {
      setAddingUser(false);
    }
  }

  const publishedLessons = data.lessons.filter((l) => l.status === "PUBLISHED");
  const pendingLessons = data.lessons.filter((l) => l.status !== "PUBLISHED");
  const employees = data.users.filter((u) => u.system_role === "EMPLOYEE");

  const filteredEmployees =
    roleFilter === "ALL"
      ? employees
      : employees.filter((e) => e.job_role_id === roleFilter);
  const filteredLessons =
    roleFilter === "ALL"
      ? publishedLessons
      : publishedLessons.filter((l) => l.job_role_id === roleFilter);

  const progressLookup = new Map(
    data.progress.map((p) => [`${p.user_id}:${p.lesson_id}`, p])
  );

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Demo Switcher Banner (makes testing all roles & tenant isolation effortless) */}
      <div className="bg-slate-900 text-slate-200 text-xs px-4 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="font-semibold text-white">{data.company.name}</span>
          <span className="hidden sm:inline text-slate-400">· {tr.badges.tenantIsolated}</span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-slate-400 hidden md:inline">Demo rol / şirkət dəyiş:</span>
          <select
            value={data.session.id}
            onChange={(e) => onSwitchDemoUser(e.target.value)}
            className="bg-slate-800 border border-slate-700 text-white text-xs rounded-lg px-2 py-1 focus:outline-none"
          >
            {demoUsers.map((u) => (
              <option key={u.id} value={u.id}>
                [{u.company_slug.toUpperCase()}] {u.full_name} ({tr.roles[u.system_role]})
              </option>
            ))}
          </select>

          <div className="flex items-center bg-slate-800 rounded-lg p-0.5 border border-slate-700">
            <button
              onClick={() => onLangChange("az")}
              className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                lang === "az" ? "bg-teal-600 text-white" : "text-slate-400"
              }`}
            >
              AZ
            </button>
            <button
              onClick={() => onLangChange("ru")}
              className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                lang === "ru" ? "bg-teal-600 text-white" : "text-slate-400"
              }`}
            >
              RU
            </button>
          </div>
        </div>
      </div>

      {/* Main Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-700 text-white font-bold text-sm flex items-center justify-center">
              BQ
            </div>
            <div>
              <div className="font-bold text-slate-900 text-sm leading-tight">{tr.appName}</div>
              <div className="text-[11px] text-slate-500 leading-tight">
                {data.session.fullName} · {tr.roles[data.session.systemRole]}
              </div>
            </div>
          </div>

          {!isEmployee && (
            <nav className="hidden md:flex items-center gap-1">
              {(
                [
                  { id: "dashboard", label: tr.nav.dashboard, icon: LayoutDashboard },
                  { id: "matrix", label: tr.nav.matrix, icon: Grid3X3 },
                  { id: "onboarding", label: tr.nav.onboarding, icon: CalendarClock },
                  { id: "lessons", label: tr.nav.lessons, icon: BookOpen, badge: pendingLessons.length },
                  { id: "qr", label: tr.nav.qrInvite, icon: QrCode },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setTab(item.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                      active
                        ? "bg-teal-50 text-teal-800"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                    {"badge" in item && item.badge > 0 && (
                      <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-amber-500 text-white text-[10px]">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          )}

          <div className="flex items-center gap-2">
            {!isEmployee && (
              <button
                onClick={() => setShowUpload(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition"
              >
                <Upload className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{tr.nav.upload}</span>
              </button>
            )}
            <button
              onClick={onLogout}
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
              title={tr.nav.logout}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile bottom-style subnav for Admin/Trainer */}
        {!isEmployee && (
          <div className="md:hidden flex items-center overflow-x-auto gap-1 px-3 py-2 border-t border-slate-100 bg-slate-50">
            {(
              [
                { id: "dashboard", label: tr.nav.dashboard },
                { id: "matrix", label: tr.nav.matrix },
                { id: "onboarding", label: tr.nav.onboarding },
                { id: "lessons", label: `${tr.nav.lessons} (${pendingLessons.length})` },
                { id: "qr", label: tr.nav.qrInvite },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                  tab === item.id ? "bg-teal-700 text-white" : "bg-white text-slate-600 border border-slate-200"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-3 rounded-xl shadow-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6">
        {isEmployee ? (
          <EmployeeView data={data} lang={lang} onRefresh={onRefresh} />
        ) : (
          <>
            {/* ===================================================== */}
            {/* TAB 1: DASHBOARD (KPIs + Pending Review Alert)         */}
            {/* ===================================================== */}
            {tab === "dashboard" && (
              <div className="space-y-6">
                {/* Pending Trainer Approval Banner */}
                {pendingLessons.length > 0 && (
                  <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-bold text-sm text-amber-950">
                          {pendingLessons.length} təlimat AI tərəfindən hazırlanıb və təlimçi təsdiqini gözləyir
                        </div>
                        <p className="text-xs text-amber-800 mt-0.5">
                          Təsdiqsiz heç bir material yeni işçilərə dərc olunmur. Aydın olmayan yerləri və təhlükəsizlik addımlarını yoxlayın.
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => setReviewLesson(pendingLessons[0])}
                      className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0"
                    >
                      İndi yoxla və təsdiq et
                    </button>
                  </div>
                )}

                {/* 4 Core KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
                    <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                      <span>{tr.kpi.autonomyDays}</span>
                      <Clock className="w-4 h-4 text-teal-600" />
                    </div>
                    <div className="text-3xl font-extrabold text-slate-900 mt-2">
                      {data.kpis.avgAutonomyDays}{" "}
                      <span className="text-sm font-medium text-slate-500">{tr.kpi.daysUnit}</span>
                    </div>
                    <div className="text-[11px] text-emerald-700 font-medium mt-1">
                      Hədəf: 14 gün (əvvəlki orta: 28 gün)
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
                    <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                      <span>{tr.kpi.turnover90}</span>
                      <TrendingDown className="w-4 h-4 text-amber-600" />
                    </div>
                    <div className="text-3xl font-extrabold text-slate-900 mt-2">
                      {data.kpis.turnover90Rate}%
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      İlk 90 gündə ayrılan işçilərin nisbəti
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
                    <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                      <span>{tr.kpi.quizPassRate}</span>
                      <Award className="w-4 h-4 text-emerald-600" />
                    </div>
                    <div className="text-3xl font-extrabold text-slate-900 mt-2">
                      {data.kpis.quizPassRate}%
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      Minimum keçid balı: 80%
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
                    <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                      <span>{tr.kpi.retainedLessons}</span>
                      <Building2 className="w-4 h-4 text-teal-700" />
                    </div>
                    <div className="text-3xl font-extrabold text-slate-900 mt-2">
                      {data.kpis.totalPublishedLessons}
                    </div>
                    <div className="text-[11px] text-teal-700 font-medium mt-1">
                      {data.kpis.retainedFromDeparted} təlimat ayrılan təlimçidən qorunub
                    </div>
                  </div>
                </div>

                {/* Role-based Learning Plans Overview */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  {data.roles.map((role) => {
                    const roleLessons = publishedLessons.filter((l) => l.job_role_id === role.id);
                    const roleEmps = employees.filter(
                      (e) => e.job_role_id === role.id && e.status === "ACTIVE"
                    );
                    return (
                      <div key={role.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
                        <div className="flex items-center justify-between mb-3">
                          <h3 className="font-bold text-slate-900">{role.name_az}</h3>
                          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800">
                            {roleEmps.length} aktiv işçi
                          </span>
                        </div>
                        <div className="space-y-2">
                          {roleLessons.length === 0 ? (
                            <p className="text-xs text-slate-400">Hələ dərc olunmuş təlimat yoxdur.</p>
                          ) : (
                            roleLessons.map((l) => (
                              <div
                                key={l.id}
                                className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-slate-50 border border-slate-100"
                              >
                                <span className="font-medium text-slate-800 truncate pr-2">
                                  {l.title}
                                </span>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600 shrink-0">
                                  {l.onboarding_phase} gün
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ===================================================== */}
            {/* TAB 2: SKILLS MATRIX (Bacarıq cədvəli)                 */}
            {/* ===================================================== */}
            {tab === "matrix" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h1 className="text-lg font-bold text-slate-900">{tr.nav.matrix}</h1>
                    <p className="text-xs text-slate-500">
                      Kimin nəyi bildiyini real vaxtda görün və yerində 1 kliklə praktiki təsdiq verin.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={roleFilter}
                      onChange={(e) => setRoleFilter(e.target.value)}
                      className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-200 rounded-xl"
                    >
                      <option value="ALL">Bütün vəzifələr</option>
                      {data.roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name_az}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                        <th className="p-3.5 font-bold sticky left-0 bg-slate-50 min-w-[180px]">
                          İşçi / Vəzifə
                        </th>
                        {filteredLessons.map((les) => (
                          <th key={les.id} className="p-3.5 font-bold min-w-[170px]">
                            <div className="text-slate-800 normal-case font-bold text-xs line-clamp-2">
                              {les.title}
                            </div>
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              {les.job_role_name} · {les.onboarding_phase} gün
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {filteredEmployees
                        .filter((e) => e.status === "ACTIVE")
                        .map((emp) => (
                          <tr key={emp.id} className="hover:bg-slate-50/70">
                            <td className="p-3.5 sticky left-0 bg-white border-r border-slate-100">
                              <div className="font-bold text-slate-900">{emp.full_name}</div>
                              <div className="text-[11px] text-slate-500">
                                {emp.job_role_name} · {emp.daysSinceStart}-ci gün
                              </div>
                            </td>
                            {filteredLessons.map((les) => {
                              const applicable = !emp.job_role_id || emp.job_role_id === les.job_role_id;
                              if (!applicable) {
                                return (
                                  <td key={les.id} className="p-3.5 text-center text-slate-300">
                                    —
                                  </td>
                                );
                              }
                              const p = progressLookup.get(`${emp.id}:${les.id}`);
                              if (p?.practical_confirmed === 1) {
                                return (
                                  <td key={les.id} className="p-3.5">
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px]">
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      Müstəqil
                                    </span>
                                    {p.best_score > 0 && (
                                      <div className="text-[10px] text-slate-400 mt-1">
                                        Test: {p.best_score}%
                                      </div>
                                    )}
                                  </td>
                                );
                              }
                              if (p?.quiz_passed === 1) {
                                return (
                                  <td key={les.id} className="p-3.5 space-y-1.5">
                                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[11px]">
                                      Nəzəri ({p.best_score}%)
                                    </span>
                                    <div>
                                      <button
                                        onClick={() => handleConfirmPractical(emp.id, les.id)}
                                        className="text-[11px] font-bold text-teal-700 hover:text-teal-900 underline"
                                      >
                                        + Praktiki təsdiqlə
                                      </button>
                                    </div>
                                  </td>
                                );
                              }
                              return (
                                <td key={les.id} className="p-3.5">
                                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500 font-medium text-[11px]">
                                    Başlanmayıb
                                  </span>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ===================================================== */}
            {/* TAB 3: 30/60/90 DAY ONBOARDING TRACKER                 */}
            {/* ===================================================== */}
            {tab === "onboarding" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h1 className="text-lg font-bold text-slate-900">
                      İlk 30 / 60 / 90 gün adaptasiya izləməsi
                    </h1>
                    <p className="text-xs text-slate-500">
                      Hər yeni işçinin mərhələlər üzrə irəliləyişi və müstəqil işə başlama müddəti.
                    </p>
                  </div>
                  {isAdmin && (
                    <button
                      onClick={() => setShowAddUser(true)}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>Yeni işçi əlavə et</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {data.users
                    .filter((u) => u.system_role !== "ADMIN")
                    .map((emp) => {
                      const roleLessons = publishedLessons.filter(
                        (l) => !emp.job_role_id || l.job_role_id === emp.job_role_id
                      );
                      const calcPhase = (phase: 30 | 60 | 90) => {
                        const list = roleLessons.filter((l) => l.onboarding_phase === phase);
                        if (list.length === 0) return { done: 0, total: 0 };
                        const done = list.filter((l) => {
                          const p = progressLookup.get(`${emp.id}:${l.id}`);
                          return p && (p.practical_confirmed === 1 || p.quiz_passed === 1);
                        }).length;
                        return { done, total: list.length };
                      };
                      const p30 = calcPhase(30);
                      const p60 = calcPhase(60);
                      const p90 = calcPhase(90);

                      return (
                        <div
                          key={emp.id}
                          className={`bg-white rounded-2xl border p-5 shadow-xs ${
                            emp.status === "DEPARTED" ? "border-slate-200 opacity-80 bg-slate-50" : "border-slate-200"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <h3 className="font-bold text-slate-900">{emp.full_name}</h3>
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                    emp.status === "ACTIVE"
                                      ? "bg-emerald-100 text-emerald-800"
                                      : "bg-slate-200 text-slate-700"
                                  }`}
                                >
                                  {tr.status[emp.status]}
                                </span>
                              </div>
                              <div className="text-xs text-slate-500 mt-0.5">
                                {emp.job_role_name || tr.roles[emp.system_role]} · {emp.phone} ·{" "}
                                <strong>{emp.daysSinceStart}-ci gün</strong>
                              </div>
                            </div>

                            {isAdmin && (
                              <button
                                onClick={() => handleToggleUserStatus(emp.id, emp.status)}
                                className="text-[11px] font-semibold px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 flex items-center gap-1"
                              >
                                <UserMinus className="w-3.5 h-3.5" />
                                <span>
                                  {emp.status === "ACTIVE" ? "İşdən ayır" : "Aktiv et"}
                                </span>
                              </button>
                            )}
                          </div>

                          {emp.autonomyDays && (
                            <div className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800">
                              <Award className="w-3.5 h-3.5" />
                              <span>Müstəqil işə başlama: {emp.autonomyDays} gün</span>
                            </div>
                          )}

                          {emp.system_role === "EMPLOYEE" && (
                            <div className="mt-4 grid grid-cols-3 gap-2">
                              {[
                                { label: "İlk 30 gün", data: p30, active: emp.currentPhase === 30 },
                                { label: "31–60 gün", data: p60, active: emp.currentPhase === 60 },
                                { label: "61–90 gün", data: p90, active: emp.currentPhase === 90 },
                              ].map((box) => (
                                <div
                                  key={box.label}
                                  className={`p-2.5 rounded-xl border text-center ${
                                    box.active
                                      ? "border-teal-300 bg-teal-50/50"
                                      : "border-slate-100 bg-slate-50"
                                  }`}
                                >
                                  <div className="text-[10px] font-semibold text-slate-500">
                                    {box.label}
                                  </div>
                                  <div className="text-sm font-extrabold text-slate-900 mt-0.5">
                                    {box.data.total > 0
                                      ? `${box.data.done}/${box.data.total}`
                                      : "—"}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {/* ===================================================== */}
            {/* TAB 4: LESSONS / KNOWLEDGE BASE (Təlimatlar)           */}
            {/* ===================================================== */}
            {tab === "lessons" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h1 className="text-lg font-bold text-slate-900">
                      Şirkətin Bilik Bazası və Təlimatlar
                    </h1>
                    <p className="text-xs text-slate-500">
                      İşçi getsə də, təsdiqlənmiş bütün təlimatlar şirkətin bazasında qorunur.
                    </p>
                  </div>
                  <button
                    onClick={() => setShowUpload(true)}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Yeni video yüklə</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {data.lessons.map((les) => (
                    <div
                      key={les.id}
                      className={`bg-white rounded-2xl border p-5 shadow-xs flex flex-col justify-between gap-3 ${
                        les.status !== "PUBLISHED" ? "border-amber-300 bg-amber-50/20" : "border-slate-200"
                      }`}
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5 mb-2">
                          <span
                            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                              les.status === "PUBLISHED"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {tr.status[les.status]}
                          </span>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                            {les.job_role_name} · {les.onboarding_phase} gün
                          </span>
                          {les.ai_error && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-800">
                              AI işləmədi
                            </span>
                          )}
                          {les.unclearCount > 0 && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-200 text-amber-900">
                              {les.unclearCount} aydın deyil
                            </span>
                          )}
                          {les.safetyTotal > les.safetyConfirmed && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800">
                              Gigiyena təsdiqi lazımdır
                            </span>
                          )}
                        </div>

                        <h3 className="font-bold text-slate-900 text-base">{les.title}</h3>
                        <p className="text-xs text-slate-500 mt-1">{les.description}</p>

                        <div className="mt-3 space-y-1.5 text-[11px] text-slate-600">
                          <div>
                            Müəllif: <strong>{les.author_name_snapshot}</strong> · {les.steps.length} addım ·{" "}
                            {les.quiz.length} sual
                          </div>
                          {les.author_current_status === "DEPARTED" && (
                            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-teal-50 text-teal-800 font-semibold">
                              <Users className="w-3 h-3" />
                              <span>{tr.badges.authorDeparted}</span>
                            </div>
                          )}
                          {les.video_deleted === 1 && (
                            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 font-semibold">
                              <VideoOff className="w-3 h-3" />
                              <span>{tr.badges.videoDeleted}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-400">
                          Razılıq: {les.consent_person_name}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {les.video_deleted === 0 && (
                            <button
                              onClick={() => handleQuickDeleteVideo(les.id)}
                              className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 flex items-center gap-1"
                              title="Videonu sil (mətn təlimat qalır)"
                            >
                              <VideoOff className="w-3.5 h-3.5" />
                              <span>Videonu sil</span>
                            </button>
                          )}
                          <button
                            onClick={() => setReviewLesson(les)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1 ${
                              les.status !== "PUBLISHED"
                                ? "bg-amber-600 hover:bg-amber-700 text-white"
                                : "bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200"
                            }`}
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span>
                              {les.status !== "PUBLISHED"
                                ? "Yoxla və Dərc et"
                                : les.video_path
                                ? "Video dəyiş / Redaktə"
                                : "Video yüklə / Redaktə"}
                            </span>
                          </button>
                          <button
                            onClick={() => handleQuickDeleteLesson(les.id, les.title)}
                            className="p-1.5 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                            title="Təlimatı tam sil"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ===================================================== */}
            {/* TAB 5: QR INVITE & ZERO-COST LOGIN                     */}
            {/* ===================================================== */}
            {tab === "qr" && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                <div className="md:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 text-center shadow-xs">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-700 bg-teal-50 px-3 py-1 rounded-full mb-3">
                    <QrCode className="w-4 h-4" />
                    <span>Mətbəx / Personal otağı üçün QR Poster</span>
                  </div>
                  <h2 className="font-bold text-slate-900 text-lg">{data.company.name}</h2>
                  <p className="text-xs text-slate-500 mt-1 mb-4">
                    Yeni işçi telefon kamerası ilə bu QR-ı oxudub nömrə və 4 rəqəmli PIN-i ilə dərhal öyrənmə planına daxil olur (0 AZN SMS xərci).
                  </p>

                  {data.qrDataUrl && (
                    <img
                      src={data.qrDataUrl}
                      alt="QR Login"
                      className="mx-auto w-56 h-56 rounded-xl border border-slate-200 p-2 bg-white"
                    />
                  )}

                  <div className="mt-4 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-700 break-all">
                    {data.qrLoginUrl}
                  </div>
                </div>

                <div className="md:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
                  <h3 className="font-bold text-slate-900 text-base mb-1">
                    Aktiv işçilərin giriş məlumatları
                  </h3>
                  <p className="text-xs text-slate-500 mb-4">
                    Demo PIN-lər: Admin <code>1111</code> · Təlimçi <code>2222</code> · Yeni işçi{" "}
                    <code>1234</code>
                  </p>
                  <div className="divide-y divide-slate-100">
                    {data.users
                      .filter((u) => u.status === "ACTIVE")
                      .map((u) => (
                        <div key={u.id} className="py-3 flex items-center justify-between text-xs">
                          <div>
                            <div className="font-bold text-slate-900">{u.full_name}</div>
                            <div className="text-slate-500">
                              {u.job_role_name || tr.roles[u.system_role]}
                            </div>
                          </div>
                          <div className="text-right font-mono text-slate-700">
                            <div>{u.phone}</div>
                            <div className="text-[11px] text-slate-400">
                              Şirkət kodu: {data.company.slug}
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Modals */}
      {showUpload && (
        <VideoUploadModal
          roles={data.roles}
          defaultPersonName={data.session.fullName}
          onClose={() => setShowUpload(false)}
          onCreated={(newLessonId, aiError) => {
            setShowUpload(false);
            showToast(
              aiError
                ? `Dərs saxlanıldı, amma AI təlimat hazırlamadı. ${aiError}`
                : "AI təlimatı hazırladı. İndi yoxlayıb təsdiq edin."
            );
            onRefresh();
            setTab("lessons");
            // Open review modal after refresh
            setTimeout(() => {
              fetch("/api/bootstrap")
                .then((r) => r.json())
                .then((fresh: BootstrapData) => {
                  const found = fresh.lessons?.find((l) => l.id === newLessonId);
                  if (found) setReviewLesson(found);
                });
            }, 300);
          }}
        />
      )}

      {reviewLesson && (
        <LessonReviewModal
          lesson={reviewLesson}
          onClose={() => setReviewLesson(null)}
          onSaved={() => {
            setReviewLesson(null);
            showToast("Təlimat yadda saxlanıldı!");
            onRefresh();
          }}
        />
      )}

      {/* Add Employee Modal */}
      {showAddUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md p-5">
            <h3 className="font-bold text-slate-900 text-base mb-1">Yeni işçi əlavə et</h3>
            <p className="text-xs text-slate-500 mb-4">
              İşçi QR kodu skan edib aşağıdakı telefon və 4 rəqəmli PIN ilə daxil olacaq.
            </p>
            <form onSubmit={handleCreateUser} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Ad və soyad *</label>
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Məs: Orxan Vəliyev"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Telefon nömrəsi *</label>
                <input
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">4 rəqəmli PIN *</label>
                  <input
                    maxLength={4}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Vəzifə *</label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                  >
                    {data.roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name_az}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddUser(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Ləğv et
                </button>
                <button
                  type="submit"
                  disabled={addingUser}
                  className="px-4 py-2 text-xs font-bold text-white bg-teal-700 hover:bg-teal-800 rounded-xl"
                >
                  {addingUser ? "..." : "Əlavə et"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
