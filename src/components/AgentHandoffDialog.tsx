"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, X } from "lucide-react";
import Notice from "@/components/Notice";
import { useLanguage } from "@/contexts/LanguageContext";
import type { Agent } from "@/lib/agentcloud";
import { callApi, FIELD, PRIMARY, SECONDARY } from "@/lib/api-client";

/** Passa un sottotitolo a un agente di AgentCloud e ne mostra la risposta. */
export default function AgentHandoffDialog({
  subtitle,
  onClose,
}: {
  subtitle: { id: string; videoTitle: string };
  onClose: () => void;
}) {
  const { language, t } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  const [agents, setAgents] = useState<Agent[] | null>(null);
  const [slug, setSlug] = useState("");
  const [instruction, setInstruction] = useState("");
  const [answer, setAnswer] = useState<{ reply: string; partial: boolean } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const loading = !agents && !error;

  useEffect(() => {
    // showModal dà blocco del focus, Esc e sfondo inerte
    dialog.current?.showModal();
    callApi(`/api/agentcloud/agents?language=${language}`)
      .then((data: { agents: Agent[] }) => {
        setAgents(data.agents);
        setSlug(data.agents[0]?.slug ?? ""); // gli agenti attivi arrivano per primi
      })
      .catch((err: Error) => setError(err.message));
  }, [language]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  };

  const connect = () =>
    run(async () => window.location.assign((await callApi("/api/agentcloud/connect", "POST")).url));

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () =>
      setAnswer(
        await callApi("/api/agentcloud/agents", "POST", { agent: slug, instruction, subtitleId: subtitle.id, language })
      )
    );
  };

  const copy = () =>
    navigator.clipboard.writeText(answer!.reply).then(
      () => setCopied(true),
      () => setError("acCopyFailed")
    );

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="handoff-title"
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl bg-white p-6 shadow-2xl backdrop:bg-slate-900/50"
    >
      <div className="flex items-start justify-between gap-4 mb-5">
        <div className="min-w-0">
          <h2 id="handoff-title" className="text-xl font-bold text-slate-900">{t("acHandoff")}</h2>
          <p className="text-sm text-slate-500 mt-1 break-words">{subtitle.videoTitle}</p>
        </div>
        <button
          onClick={() => dialog.current?.close()}
          aria-label={t("acClose")}
          className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-50"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="space-y-4">
        {loading && <Loader2 role="status" aria-label={t("wsLoading")} className="w-6 h-6 mx-auto text-primary animate-spin" />}

        {error === "acNotConnected" ? (
          <>
            <p className="text-sm text-slate-600">{t("acNotConnected")}</p>
            <button onClick={connect} disabled={busy} className={PRIMARY}>{t("acLink")}</button>
          </>
        ) : answer ? (
          <>
            {answer.partial && <p className="text-sm text-slate-500">{t("acPartial")}</p>}
            <div role="status" tabIndex={0} className="max-h-[50vh] overflow-y-auto whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
              {answer.reply}
            </div>
            <button onClick={copy} className={SECONDARY}>{t(copied ? "acCopied" : "acCopy")}</button>
          </>
        ) : agents?.length === 0 ? (
          <p className="text-sm text-slate-600">{t("acNoAgents")}</p>
        ) : agents && (
          <form onSubmit={send} className="space-y-4">
            <label className="block text-sm font-medium text-slate-700">
              {t("acAgent")}
              <select value={slug} onChange={(e) => setSlug(e.target.value)} disabled={busy} className={`${FIELD} mt-1.5 w-full`}>
                {[true, false].map((owned) => {
                  const group = agents.filter((a) => a.owned === owned);
                  return group.length > 0 && (
                    <optgroup key={String(owned)} label={t(owned ? "acYourAgents" : "acOtherAgents")}>
                      {group.map((a) => <option key={a.slug} value={a.slug}>{a.name}</option>)}
                    </optgroup>
                  );
                })}
              </select>
            </label>
            <label className="block text-sm font-medium text-slate-700">
              {t("acTask")}
              <textarea
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                required
                maxLength={1000}
                rows={3}
                disabled={busy}
                placeholder={t("acTaskPlaceholder")}
                className={`${FIELD} mt-1.5 w-full resize-none`}
              />
            </label>
            <p className="text-sm text-slate-500">{t("acWhatIsSent")}</p>
            <button type="submit" disabled={busy || !instruction.trim()} className={PRIMARY}>
              {t(busy ? "acWorking" : "acSend")}
            </button>
          </form>
        )}

        {error && error !== "acNotConnected" && <Notice message={{ text: error, isError: true }} />}
      </div>
    </dialog>
  );
}
