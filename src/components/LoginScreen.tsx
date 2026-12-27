"use client";

import React, { useState } from "react";
import { Building2, KeyRound, Phone, ShieldCheck, Sparkles, UserCheck } from "lucide-react";
import type { DemoUser } from "@/types/app";
import { type Lang, t } from "@/lib/i18n";

interface LoginScreenProps {
  initialCompanySlug: string;
  demoUsers: DemoUser[];
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  onSuccess: () => void;
}

export function LoginScreen({
  initialCompanySlug,
  demoUsers,
  lang,
  onLangChange,
  onSuccess,
}: LoginScreenProps) {
  const tr = t(lang);
  const [companySlug, setCompanySlug] = useState(initialCompanySlug || "ocaq");
  const [phone, setPhone] = useState("+994501000004");
  const [pin, setPin] = useState("1234");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handlePinLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companySlug, phone, pin }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Giriş alınmadı");
      } else {
        onSuccess();
      }
    } catch {
      setError("Şəbəkə xətası baş verdi");
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin(userId: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ demoUserId: userId }),
      });
      if (res.ok) {
        onSuccess();
      } else {
        const data = await res.json();
        setError(data.error || "Xəta");
      }
    } finally {
      setLoading(false);
    }
  }

  const groupedByCompany = demoUsers.reduce<Record<string, { name: string; slug: string; users: DemoUser[] }>>(
    (acc, u) => {
      if (!acc[u.company_id]) {
        acc[u.company_id] = { name: u.company_name, slug: u.company_slug, users: [] };
      }
      acc[u.company_id].users.push(u);
      return acc;
    },
    {}
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-teal-50/40 to-slate-100 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-4xl">
        {/* Top bar */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-teal-700 text-white flex items-center justify-center font-bold text-xl shadow-sm">
              BQ
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">{tr.appName}</h1>
              <p className="text-xs text-slate-500">{tr.appSubtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-1 shadow-xs">
            <button
              onClick={() => onLangChange("az")}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition ${
                lang === "az" ? "bg-teal-700 text-white" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              AZ
            </button>
            <button
              onClick={() => onLangChange("ru")}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition ${
                lang === "ru" ? "bg-teal-700 text-white" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              RU
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Left: Standard Mobile-First QR / Phone + PIN Login */}
          <div className="md:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
            <div className="flex items-center gap-2 text-teal-700 font-semibold text-sm mb-1">
              <ShieldCheck className="w-4 h-4" />
              <span>{lang === "az" ? "QR / Telefon + PIN Giriş" : "Вход по QR / Телефону + PIN"}</span>
            </div>
            <p className="text-xs text-slate-500 mb-5">
              {lang === "az"
                ? "SMS xərci olmadan sadə və sürətli giriş. Yeni işçi QR-ı skan edib nömrə və 4 rəqəmli PIN ilə daxil olur."
                : "Быстрый вход без затрат на SMS. Новый сотрудник сканирует QR и вводит телефон и 4-значный PIN."}
            </p>

            <form onSubmit={handlePinLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {lang === "az" ? "Şirkət kodu (QR-dan gəlir)" : "Код компании (из QR)"}
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    value={companySlug}
                    onChange={(e) => setCompanySlug(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600"
                    placeholder="ocaq"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {lang === "az" ? "Telefon nömrəsi" : "Номер телефона"}
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600"
                    placeholder="+994501000004"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {lang === "az" ? "4 rəqəmli PIN" : "4-значный PIN"}
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="password"
                    maxLength={4}
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 text-sm tracking-widest border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600"
                    placeholder="••••"
                    required
                  />
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm transition disabled:opacity-50"
              >
                {loading ? "..." : tr.actions.login}
              </button>
            </form>
          </div>

          {/* Right: 1-Click Demo Access (Multi-role & Multi-tenant proof) */}
          <div className="md:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
            <div className="flex items-center gap-2 text-amber-700 font-semibold text-sm mb-1">
              <Sparkles className="w-4 h-4" />
              <span>
                {lang === "az"
                  ? "1 kliklə Demo Giriş (Bütün rolları və şirkət təcridini sına)"
                  : "Демо-вход в 1 клик (Все роли и изоляция компаний)"}
              </span>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              {lang === "az"
                ? "Hər şirkətin məlumat bazası tam ayrıdır. İstənilən rola klikləyib bütün axını dərhal test edin."
                : "База каждой компании полностью изолирована. Нажмите на любую роль для мгновенного теста."}
            </p>

            <div className="space-y-4">
              {Object.values(groupedByCompany).map((group) => (
                <div key={group.slug} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                  <div className="flex items-center justify-between mb-2.5">
                    <div className="flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-teal-700" />
                      <span className="font-semibold text-sm text-slate-900">{group.name}</span>
                    </div>
                    <span className="text-[11px] font-mono bg-white border border-slate-200 px-2 py-0.5 rounded text-slate-600">
                      kod: {group.slug}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {group.users.map((u) => {
                      const roleBadgeColor =
                        u.system_role === "ADMIN"
                          ? "bg-slate-900 text-white"
                          : u.system_role === "TRAINER"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-teal-100 text-teal-800";

                      return (
                        <button
                          key={u.id}
                          disabled={loading}
                          onClick={() => handleDemoLogin(u.id)}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-slate-200 hover:border-teal-500 hover:shadow-xs transition text-left"
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-sm text-slate-900 truncate flex items-center gap-1.5">
                              <UserCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="truncate">{u.full_name}</span>
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {u.job_role_name || tr.roles[u.system_role]} · {u.phone}
                            </div>
                          </div>
                          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${roleBadgeColor}`}>
                            {tr.roles[u.system_role]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
