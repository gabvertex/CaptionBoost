"use client";

import { useEffect, useState } from "react";
import { Bot } from "lucide-react";
import Notice, { type NoticeMessage } from "@/components/Notice";
import { useLanguage } from "@/contexts/LanguageContext";
import { callApi, PRIMARY, SECONDARY } from "@/lib/api-client";

interface Status {
  connected: boolean;
  email: string | null;
  granted: boolean;
}

const OUTCOMES: Record<string, string> = {
  connected: "acOutcomeConnected",
  denied: "acOutcomeDenied",
  expired: "acOutcomeExpired",
};

// La scheda arriva dopo i dati: il browser non può scorrere da solo fino a #agentcloud
const scrollToCard = (card: HTMLDivElement | null) => {
  if (window.location.hash === "#agentcloud") card?.scrollIntoView({ block: "center" });
};

/** Impostazioni: collega e scollega AgentCloud. Non compare se il servizio non risponde. */
export default function AgentCloudSettings() {
  const { t } = useLanguage();
  const [status, setStatus] = useState<Status | null>(null);
  const [message, setMessage] = useState<NoticeMessage | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const outcome = new URLSearchParams(window.location.search).get("agentcloud");
    callApi("/api/agentcloud")
      .then((data: Status) => {
        setStatus(data);
        if (!outcome) return;
        setMessage({ text: OUTCOMES[outcome] ?? "acFailed", isError: outcome !== "connected" });
        window.history.replaceState(null, "", `${window.location.pathname}#agentcloud`);
      })
      .catch(() => {});
  }, []);

  if (!status) return null;
  const linked = status.connected || status.granted;

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setMessage(null);
    try {
      await action();
    } catch (error) {
      setMessage({ text: (error as Error).message, isError: true });
    }
    setBusy(false);
  };

  const connect = () =>
    run(async () => window.location.assign((await callApi("/api/agentcloud/connect", "POST")).url));

  const disconnect = () =>
    run(async () => {
      const { revoked } = await callApi("/api/agentcloud", "DELETE");
      setStatus({ connected: false, email: null, granted: false });
      setMessage({ text: revoked ? "acUnlinked" : "acUnlinkedHere", isError: !revoked });
    });

  return (
    <div
      ref={scrollToCard}
      className="bg-white rounded-2xl border border-slate-100 p-6 sm:p-8 mb-6 shadow-sm hover:shadow-md hover:border-primary/20 transition-all duration-300"
    >
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-primary-50 flex items-center justify-center shrink-0">
          <Bot className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-900">AgentCloud</h2>
          <p className="text-sm text-slate-500">{t("acIntro")}</p>
        </div>
      </div>
      {linked && (
        <ul className="mb-4 space-y-1 text-sm text-slate-700">
          {status.connected && <li className="break-words">{t("acLinkedAs")} {status.email}</li>}
          {status.granted && <li>{t("acGranted")}</li>}
        </ul>
      )}
      <Notice message={message} />
      <div className="flex flex-wrap gap-2 mt-4">
        {!status.connected && (
          <button onClick={connect} disabled={busy} className={PRIMARY}>{t("acLink")}</button>
        )}
        {linked && (
          <button onClick={disconnect} disabled={busy} className={SECONDARY}>{t("acUnlink")}</button>
        )}
      </div>
    </div>
  );
}
