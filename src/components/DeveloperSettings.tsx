"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/contexts/LanguageContext";

interface Settings {
  paid: boolean;
  hasApiKey: boolean;
  webhookUrl: string;
  webhookSecret: string;
}

const PRIMARY =
  "px-5 py-2.5 rounded-xl text-sm font-semibold bg-primary text-white disabled:opacity-60";
const SECONDARY =
  "px-5 py-2.5 rounded-xl text-sm font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-60";
const CODE = "block mt-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono break-all";

async function call(method: string, body?: unknown) {
  const res = await fetch("/api/account/developer", {
    method,
    ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "genericError");
  return data;
}

/** Chiave API e webhook dell'utente. */
export default function DeveloperSettings() {
  const { t } = useLanguage();
  const { status } = useAuth();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [url, setUrl] = useState("");
  const [newKey, setNewKey] = useState("");
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (status !== "authenticated") return;
    call("GET")
      .then((data: Settings) => {
        setSettings(data);
        setUrl(data.webhookUrl);
      })
      .catch((error: Error) => setMessage({ text: error.message, isError: true }));
  }, [status]);

  const run = async (action: () => Promise<string | void>) => {
    setBusy(true);
    setMessage(null);
    try {
      const text = await action();
      if (text) setMessage({ text, isError: false });
    } catch (error) {
      setMessage({ text: (error as Error).message, isError: true });
    } finally {
      setBusy(false);
    }
  };

  const update = (values: Partial<Settings>) =>
    setSettings((prev) => (prev ? { ...prev, ...values } : prev));

  const createKey = () => {
    if (settings?.hasApiKey && !confirm(t("devConfirmReplace"))) return;
    void run(async () => {
      const { apiKey } = await call("POST");
      setNewKey(apiKey);
      update({ hasApiKey: true });
    });
  };

  const revokeKey = () => {
    if (!confirm(t("devConfirmRevoke"))) return;
    void run(async () => {
      await call("DELETE");
      setNewKey("");
      update({ hasApiKey: false });
      return "devKeyRevoked";
    });
  };

  const saveWebhook = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const { delivered, ...saved } = await call("PUT", { webhookUrl: url.trim() });
      update(saved);
      setUrl(saved.webhookUrl);
      if (!saved.webhookUrl) return "devWebhookOff";
      return delivered ? "devWebhookOk" : "devWebhookNoReply";
    });
  };

  if (status === "loading" || (status === "authenticated" && !settings && !message)) return null;

  return (
    <section className="rounded-2xl border border-slate-100 shadow-sm p-6 space-y-6">
      {message && (
        <div
          role={message.isError ? "alert" : "status"}
          className={`p-3 rounded-xl text-sm border ${
            message.isError
              ? "bg-rose-50 border-rose-200 text-rose-700"
              : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          {t(message.text)}
        </div>
      )}

      {status !== "authenticated" ? (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-slate-600">{t("devSignIn")}</p>
          <Link href="/login?callbackUrl=/developers" className={PRIMARY}>{t("login")}</Link>
        </div>
      ) : settings && !settings.paid ? (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-slate-600">{t("devPaidOnly")}</p>
          <Link href="/pricing" className={PRIMARY}>{t("viewPlans")}</Link>
        </div>
      ) : settings && (
        <>
          <div>
            <h2 className="font-bold text-slate-900">{t("devKeyTitle")}</h2>
            <p className="text-sm text-slate-500 mt-1">
              {t(settings.hasApiKey ? "devKeyActive" : "devKeyNone")}
            </p>
            {newKey && (
              <div role="status" className="mt-3 text-sm text-slate-700">
                {t("devKeyOnce")}
                <code className={CODE}>{newKey}</code>
              </div>
            )}
            <div className="flex flex-wrap gap-2 mt-4">
              <button onClick={createKey} disabled={busy} className={PRIMARY}>
                {t(settings.hasApiKey ? "devReplaceKey" : "devCreateKey")}
              </button>
              {settings.hasApiKey && (
                <button onClick={revokeKey} disabled={busy} className={SECONDARY}>{t("devRevokeKey")}</button>
              )}
            </div>
          </div>

          <form onSubmit={saveWebhook} className="pt-6 border-t border-slate-100">
            <h2 className="font-bold text-slate-900">Webhook</h2>
            <label htmlFor="webhook-url" className="block text-sm text-slate-500 mt-1 mb-3">
              {t("devWebhookLabel")}
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                id="webhook-url"
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://"
                className="flex-1 min-w-60 px-4 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
              />
              <button type="submit" disabled={busy} className={PRIMARY}>{t("devSaveWebhook")}</button>
            </div>
            {settings.webhookSecret && (
              <div className="mt-4 text-sm text-slate-600">
                {t("devWebhookSecret")}
                <code className={CODE}>{settings.webhookSecret}</code>
              </div>
            )}
          </form>
        </>
      )}
    </section>
  );
}
