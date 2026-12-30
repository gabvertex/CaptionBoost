"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { callApi, SECONDARY } from "@/lib/api-client";
import { ROLES, type AuditLog, type buildReport, type Role } from "@/lib/workspace-rules";

interface Activity {
  report: ReturnType<typeof buildReport>;
  logs: AuditLog[];
}

/** Dettagli utili a chi legge: titolo del video, persona o valori cambiati. */
function describe({ details }: AuditLog, t: (key: string) => string): string {
  const label = (value: unknown) =>
    ROLES.includes(value as Role) ? t(`wsRole${String(value)[0].toUpperCase()}${String(value).slice(1)}`) : value;
  const { title, language, email, role, from, to, name } = details;
  const change = from !== undefined && to !== undefined ? `${label(from)} → ${label(to)}` : "";
  return [title, language && String(language).toUpperCase(), email, role && label(role), change, name].filter(Boolean).join(" · ");
}

function Ranking({ title, rows }: { title: string; rows: { name: string; total: number }[] }) {
  const max = rows[0]?.total || 1;
  return (
    <div>
      <h3 className="text-sm font-semibold text-slate-700">{title}</h3>
      <ul className="mt-2 space-y-2">
        {rows.map((r) => (
          <li key={r.name} className="text-sm">
            <div className="flex justify-between gap-3 text-slate-600">
              <span className="truncate">{r.name}</span>
              <span className="font-semibold text-slate-900">{r.total}</span>
            </div>
            <div className="h-1.5 mt-1 rounded bg-slate-100">
              <div className="h-full rounded bg-primary" style={{ width: `${(r.total / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Report degli ultimi 30 giorni e registro delle azioni, per amministratori. */
export default function WorkspaceActivity() {
  const { t, language } = useLanguage();
  const [activity, setActivity] = useState<Activity | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    callApi("/api/workspace/activity").then(setActivity).catch((e: Error) => setError(e.message));
  }, []);

  if (error) return <p role="alert" className="text-sm text-rose-700">{t(error)}</p>;
  if (!activity) return null;
  const { report, logs } = activity;
  const locale = language === "it" ? "it-IT" : "en-US";

  return (
    <>
      <section className="rounded-2xl border border-slate-100 shadow-sm p-6">
        <h2 className="font-bold text-slate-900">{t("wsReportTitle")}</h2>
        <dl className="grid grid-cols-3 gap-4 mt-4">
          {[
            ["wsReportSubtitles", report.subtitles],
            ["wsReportVideos", report.videos],
            ["wsReportLines", report.lines],
          ].map(([key, value]) => (
            <div key={key}>
              <dt className="text-xs text-slate-500">{t(String(key))}</dt>
              <dd className="text-2xl font-bold text-slate-900">{Number(value).toLocaleString(locale)}</dd>
            </div>
          ))}
        </dl>
        {report.subtitles > 0 && (
          <div className="grid sm:grid-cols-2 gap-6 mt-6">
            <Ranking title={t("wsReportByMember")} rows={report.byMember} />
            <Ranking
              title={t("wsReportByLanguage")}
              rows={report.byLanguage.map((r) => ({ ...r, name: r.name.toUpperCase() }))}
            />
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-100 shadow-sm p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-bold text-slate-900">{t("wsLogTitle")}</h2>
          <a href="/api/workspace/activity?format=csv" download className={SECONDARY}>{t("wsLogExport")}</a>
        </div>
        <ul className="mt-3 divide-y divide-slate-100 max-h-96 overflow-y-auto" tabIndex={0} aria-label={t("wsLogTitle")}>
          {logs.map((log, i) => (
            <li key={i} className="py-2.5 text-sm">
              <span className="text-slate-900">{t(`log.${log.action}`)}</span>{" "}
              <span className="text-slate-600 break-words">{describe(log, t)}</span>
              <div className="text-xs text-slate-500 break-all">
                {log.actor} · {new Date(log.createdAt).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" })}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
