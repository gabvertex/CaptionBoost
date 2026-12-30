"use client";

import { useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/contexts/LanguageContext";
import { callApi, FIELD, PRIMARY } from "@/lib/api-client";

const SUPPORT_EMAIL = "gabriele.forestieri0912@gmail.com";

interface Message {
  from: "user" | "assistant";
  text: string;
}

/** Assistente AI per gli abbonati, con l'email per parlare con una persona. */
export default function SupportChat({ paid }: { paid: boolean }) {
  const { t, language } = useLanguage();
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const ask = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: Message[] = [...messages, { from: "user", text: question.trim() }];
    setBusy(true);
    setError("");
    try {
      const { answer } = await callApi("/api/support", "POST", { messages: next, language });
      setMessages([...next, { from: "assistant", text: answer }]);
      setQuestion("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section id="support" className="rounded-2xl border border-slate-100 shadow-sm p-6 sm:p-8 mb-8">
      <h2 className="text-lg font-bold text-slate-900">{t("supportTitle")}</h2>
      <p className="text-sm text-slate-500 mt-1">
        {t("supportNote")}{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`} className="text-primary underline break-all">{SUPPORT_EMAIL}</a>
      </p>
      {paid ? (
        <>
          <div role="log" aria-live="polite" className="space-y-3 mt-4">
            {messages.map((m, i) => (
              <p
                key={i}
                className={`p-3 rounded-xl text-sm whitespace-pre-wrap break-words ${
                  m.from === "user" ? "bg-primary-50 text-slate-900 ml-8" : "bg-slate-50 text-slate-700 mr-8"
                }`}
              >
                {m.text}
              </p>
            ))}
          </div>
          {error && <p role="alert" className="text-sm text-rose-700 mt-3">{t(error)}</p>}
          <form onSubmit={ask} className="flex flex-wrap gap-2 mt-4">
            <input
              required
              maxLength={1000}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              aria-label={t("supportPlaceholder")}
              placeholder={t("supportPlaceholder")}
              className={`${FIELD} flex-1 min-w-48`}
            />
            <button type="submit" disabled={busy || !question.trim()} className={PRIMARY}>
              {t(busy ? "supportBusy" : "supportAsk")}
            </button>
          </form>
        </>
      ) : (
        <p className="text-sm text-slate-600 mt-4">
          {t("supportPaidOnly")} <Link href="/pricing" className="text-primary underline">{t("viewPlans")}</Link>
        </p>
      )}
    </section>
  );
}
