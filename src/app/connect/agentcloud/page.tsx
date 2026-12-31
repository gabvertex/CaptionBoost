"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import Notice from "@/components/Notice";
import { useLanguage } from "@/contexts/LanguageContext";
import { callApi, PRIMARY, SECONDARY } from "@/lib/api-client";

/** Consenso: AgentCloud chiede di leggere i sottotitoli dell'utente (vedi /api/mcp). */
export default function ConnectAgentCloudPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const { status, user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (status !== "unauthenticated") return;
    const here = window.location.pathname + window.location.search;
    router.replace(`/login?callbackUrl=${encodeURIComponent(here)}`);
  }, [status, router]);

  const answer = async (allow: boolean) => {
    setBusy(true);
    setError("");
    try {
      const request = Object.fromEntries(new URLSearchParams(window.location.search));
      const { url } = await callApi("/api/mcp/oauth/authorize", "POST", { ...request, allow });
      window.location.assign(url);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-10">
      {status !== "authenticated" ? (
        <Loader2 role="status" aria-label={t("wsLoading")} className="w-8 h-8 text-primary animate-spin" />
      ) : (
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-100 shadow-sm p-6 sm:p-8">
          <h1 className="text-2xl font-bold text-slate-900">{t("acConsentTitle")}</h1>
          <p className="mt-2 text-sm text-slate-500 break-words">
            Account: <strong className="text-slate-900">{user?.email}</strong>
          </p>
          <ul className="mt-5 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
            <li>{t("acConsentRead")}</li>
            <li>{t("acConsentLimits")}</li>
            <li>{t("acConsentStop")}</li>
          </ul>
          <p className="my-5 text-sm text-slate-500">{t("acConsentWarning")}</p>
          <Notice message={error ? { text: error, isError: true } : null} />
          <div className="mt-6 flex gap-3">
            <button onClick={() => answer(false)} disabled={busy} className={`${SECONDARY} flex-1`}>{t("acCancel")}</button>
            <button onClick={() => answer(true)} disabled={busy} className={`${PRIMARY} flex-1`}>{t("acLink")}</button>
          </div>
        </div>
      )}
    </main>
  );
}
