"use client";

import React, { useCallback, useEffect, useState } from "react";
import type { BootstrapData, DemoUser } from "@/types/app";
import type { Lang } from "@/lib/i18n";
import { LoginScreen } from "@/components/LoginScreen";
import { AdminTrainerApp } from "@/components/AdminTrainerApp";

export default function HomePage() {
  const [lang, setLang] = useState<Lang>("az");
  const [loading, setLoading] = useState(true);
  const [demoUsers, setDemoUsers] = useState<DemoUser[]>([]);
  const [bootstrap, setBootstrap] = useState<BootstrapData | null>(null);
  const [companySlugParam, setCompanySlugParam] = useState("ocaq");

  const loadState = useCallback(async () => {
    try {
      const meRes = await fetch("/api/auth/me", { cache: "no-store" });
      const meData = await meRes.json();
      setDemoUsers(meData.demoUsers || []);

      if (meData.session) {
        const bootRes = await fetch("/api/bootstrap", { cache: "no-store" });
        if (bootRes.ok) {
          setBootstrap(await bootRes.json());
        } else {
          setBootstrap(null);
        }
      } else {
        setBootstrap(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const c = params.get("company");
    if (c) setCompanySlugParam(c);
    loadState();
  }, [loadState]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setBootstrap(null);
  }

  async function handleSwitchDemoUser(userId: string) {
    setLoading(true);
    await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ demoUserId: userId }),
    });
    await loadState();
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-700 text-white font-bold flex items-center justify-center animate-pulse">
            BQ
          </div>
          <span className="text-xs text-slate-500 font-medium">Yüklənir...</span>
        </div>
      </div>
    );
  }

  if (!bootstrap) {
    return (
      <LoginScreen
        initialCompanySlug={companySlugParam}
        demoUsers={demoUsers}
        lang={lang}
        onLangChange={setLang}
        onSuccess={loadState}
      />
    );
  }

  return (
    <AdminTrainerApp
      data={bootstrap}
      demoUsers={demoUsers}
      lang={lang}
      onLangChange={setLang}
      onRefresh={loadState}
      onLogout={handleLogout}
      onSwitchDemoUser={handleSwitchDemoUser}
    />
  );
}
