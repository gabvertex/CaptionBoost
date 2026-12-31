"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Image from "next/image";
import { motion } from "framer-motion";
import {
  Bot,
  Subtitles,
  ExternalLink,
  Link2,
  Link2Off,
  Trash2,
  Clock,
  Globe,
  Video,
  Search,
  Loader2,
  Download,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Languages,
  Zap,
  ArrowRight,
} from "lucide-react";
import AgentHandoffDialog from "@/components/AgentHandoffDialog";
import Notice, { type NoticeMessage } from "@/components/Notice";
import { useLanguage } from "@/contexts/LanguageContext";
import { callApi } from "@/lib/api-client";
import { PRICING_CONFIG } from "@/lib/plans";
import { downloadSubtitle, EXPORT_FORMATS, type ExportFormat } from "@/lib/subtitle-export";

function formatDate(dateString: string, locale: string) {
  const date = new Date(dateString);
  return date.toLocaleDateString(locale === "it" ? "it-IT" : "en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

interface SubtitleLine {
  start?: number;
  end?: number;
  text: string;
}

interface Subtitle {
  id: string;
  videoTitle: string;
  videoUrl?: string;
  thumbnail?: string;
  language: string;
  lines: SubtitleLine[];
  updatedAt: string;
  shareToken?: string | null;
  inWorkspace: boolean;
  author: string | null;
  canDelete: boolean;
}

interface PlanInfo {
  plan: string;
  subscriptionStatus: string;
  translationsUsed?: number;
  translationsLimit?: number | "unlimited";
  translationsRemaining?: number | null;
}

const PLAN_NAMES: Record<string, string> = {
  free: "Free",
  pro: "Starter",
  team: "Pro",
};

const isPaidPlan = (plan: PlanInfo | null) =>
  plan?.subscriptionStatus === "active" && plan.plan !== "free";

function TranslationQuotaCard({ plan }: { plan: PlanInfo }) {
  const { t } = useLanguage();
  const isPaid = isPaidPlan(plan);
  const planName = PLAN_NAMES[plan.plan] || plan.plan || "Free";
  const used = Number(plan.translationsUsed || 0);
  const limit = plan.translationsLimit;
  const isUnlimited = limit === "unlimited";
  const max = isUnlimited ? 1 : Math.max(1, Number(limit || 50));
  const ratio = isUnlimited ? 100 : Math.min((used / max) * 100, 100);
  const exhausted = !isUnlimited && used >= max;
  const remaining = plan.translationsRemaining ?? Math.max(0, max - used);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`mb-8 rounded-2xl border p-6 shadow-sm transition-colors ${
        exhausted ? "border-amber-200 bg-amber-50/50" : "border-slate-100 bg-white"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
              exhausted ? "bg-amber-100 text-amber-600" : "bg-primary-50 text-primary"
            }`}
          >
            <Zap className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-slate-900">{t("monthlyTranslations")}</h2>
              <span
                className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                  isPaid
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-slate-100 text-slate-600 border border-slate-200"
                }`}
              >
                {t("planLabel")} {planName}
              </span>
            </div>
            <p className="text-sm text-slate-500 mt-0.5">
              {isUnlimited
                ? t("quotaUnlimited").replace("{plan}", planName)
                : used >= max
                ? t("quotaExhaustedFree")
                : `${t("quotaUsedPrefix")} ${used} ${t("quotaUsedMiddle")} ${max} ${t("quotaUsedSuffix")}`}
            </p>
          </div>
        </div>
        <Link
          href="/pricing"
          className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
            isPaid
              ? "border border-slate-200 text-slate-700 hover:bg-slate-50"
              : "bg-primary text-white shadow-lg shadow-primary/25 hover:shadow-primary/40"
          }`}
        >
          {isPaid ? t("managePlan") : t("upgradePremium")}
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {!isUnlimited && (
        <div className="mt-4">
          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
            <motion.div
              className={`h-full rounded-full ${exhausted ? "bg-amber-400" : "bg-primary"}`}
              initial={{ width: 0 }}
              animate={{ width: `${ratio}%` }}
              transition={{ duration: 0.6, ease: "easeOut" }}
            />
          </div>
          <p
            className={`text-xs mt-2 ${
              exhausted ? "text-amber-600 font-medium" : "text-slate-400"
            }`}
          >
            {exhausted
              ? t("limitResetNote")
              : `${t("remainingPrefix")} ${remaining} ${t("remainingSuffix")}`}
          </p>
        </div>
      )}
    </motion.div>
  );
}

export default function AccountPage() {
  const router = useRouter();
  const { status } = useAuth();
  const { language, changeLanguage, t } = useLanguage();
  const [subtitles, setSubtitles] = useState<Subtitle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showLangMenu, setShowLangMenu] = useState(false);
  const langMenuRef = useRef<HTMLDivElement>(null);
  const [plan, setPlan] = useState<PlanInfo | null>(null);
  const [canShare, setCanShare] = useState(false);
  const [notice, setNotice] = useState<NoticeMessage | null>(null);
  const [handoff, setHandoff] = useState<Subtitle | null>(null);


  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
        setShowLangMenu(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    async function loadSubtitles() {
      try {
        const res = await fetch("/api/account/subtitles");
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        setSubtitles(data.subtitles);
      } catch (err) {
        setError((err as Error).message || "Non è stato possibile caricare i sottotitoli.");
      } finally {
        setLoading(false);
      }
    }

    async function loadPlan() {
      try {
        const res = await fetch("/api/account");
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        setPlan(data.plan || null);
        setCanShare(!!data.workspace && data.workspace.role !== "viewer");
      } catch (err) {
        console.error("Errore caricamento piano:", err);
      }
    }

    if (status === "unauthenticated") {
      router.push("/login");
      return;
    }
    if (status === "authenticated") {
      loadPlan();
      loadSubtitles();
    }
  }, [status, router]);

  const handleDelete = async (id: string) => {
    if (!confirm(t("confirmDelete"))) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/account/subtitles?id=${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Eliminazione non riuscita. Riprova.");
      setSubtitles((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setDeletingId(null);
    }
  };

  const handleShare = async (sub: Subtitle, share: boolean) => {
    try {
      const { shareToken } = await callApi("/api/workspace/share", "POST", { id: sub.id, share });
      setSubtitles((prev) => prev.map((s) => (s.id === sub.id ? { ...s, shareToken } : s)));
      if (!share) {
        setNotice({ text: "shareStopped", isError: false });
        return;
      }
      const link = `${location.origin}/s/${shareToken}`;
      // Senza permesso per gli appunti il link si mostra da copiare a mano
      await navigator.clipboard.writeText(link).then(
        () => setNotice({ text: "shareCopied", isError: false }),
        () => setNotice({ text: link, isError: false })
      );
    } catch (err) {
      setNotice({ text: (err as Error).message, isError: true });
    }
  };

  const exportFormats = PRICING_CONFIG.limits[isPaidPlan(plan) ? "pro" : "free"].exportFormats;

  const handleExport = (sub: Subtitle, format: ExportFormat) => {
    if (!exportFormats.includes(format)) {
      router.push("/pricing");
      return;
    }
    downloadSubtitle(sub, format);
  };

  const filtered = subtitles.filter(
    (s) =>
      s.videoTitle?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.language?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (status !== "authenticated" || loading) {
    return (
      <div className="min-h-screen bg-white">
        <Navbar />
        <div className="flex items-center justify-center pt-32 pb-20">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
            <p className="text-slate-500 font-medium">{t("loadingSubtitles")}</p>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 sm:pt-28 pb-8 sm:pb-12">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <div className="relative" ref={langMenuRef}>
                <button
                  onClick={() => setShowLangMenu(!showLangMenu)}
                  className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-all"
                >
                  <Languages className="w-4 h-4" />
                  <span className="text-xs font-semibold tracking-wide">{language.toUpperCase()}</span>
                </button>
                {showLangMenu && (
                  <div className="absolute left-0 mt-2 w-32 bg-white border border-slate-100 rounded-2xl shadow-2xl py-2 z-50 ring-1 ring-slate-900/5">
                    {[
                      { code: "en", label: "English" },
                      { code: "it", label: "Italiano" },
                    ].map((lang) => (
                      <button
                        key={lang.code}
                        onClick={() => {
                          changeLanguage(lang.code);
                          setShowLangMenu(false);
                        }}
                        className={`w-full text-left px-4 py-2 text-sm font-medium transition-colors ${
                          language === lang.code
                            ? "text-primary bg-primary-50"
                            : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                        }`}
                      >
                        {lang.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">
              {t("mySubtitles")}
            </h1>
            <p className="text-slate-500 mt-1">
              {subtitles.length} {t("videosSaved")}
              {subtitles.length > 0 &&
                ` — ${subtitles.reduce((acc: number, s: Subtitle) => acc + s.lines.length, 0)} ${t("linesTotal")}`}
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder={t("searchSubtitles")}
              value={searchQuery}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
            />
          </div>
        </div>

        {plan && <TranslationQuotaCard plan={plan} />}

        {notice && <div className="mb-6"><Notice message={notice} /></div>}

        {error && (
          <div className="mb-6 flex items-center gap-2 p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {t(error)}
          </div>
        )}

        {filtered.length === 0 && !loading ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-20"
          >
            <div className="w-20 h-20 rounded-2xl bg-primary-50 flex items-center justify-center mx-auto mb-6">
              <Subtitles className="w-10 h-10 text-primary" />
            </div>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">
              {searchQuery ? t("noResults") : t("noSubtitles")}
            </h2>
            <p className="text-slate-500 mb-8 max-w-md mx-auto">
              {searchQuery ? t("noResults") : t("noSubtitlesDesc")}
            </p>
            {!searchQuery && (
              <a
                href="https://chromewebstore.google.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary hover:bg-primary text-white font-bold transition-all shadow-lg shadow-primary/25"
              >
                <Download className="w-4 h-4" />
                {t("installExtension")}
              </a>
            )}
          </motion.div>
        ) : (
          <div className="space-y-4">
            {filtered.map((sub, i) => (
              <motion.div
                key={sub.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03 }}
                className="rounded-2xl border border-slate-100 bg-white hover:border-primary/20 hover:shadow-md hover:shadow-primary/5 transition-all duration-300 overflow-hidden"
              >
                <div className="p-4 sm:p-6">
                  <div className="flex items-start gap-4">
                    <div className="hidden sm:block w-24 h-16 rounded-lg bg-slate-100 overflow-hidden shrink-0 relative">
                      {sub.thumbnail ? (
                        <Image
                          src={sub.thumbnail}
                          alt={sub.videoTitle}
                          fill
                          className="object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Video className="w-6 h-6 text-slate-300" />
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 sm:gap-4">
                        <div>
                          <h3 className="font-bold text-slate-900 truncate max-w-md">
                            {sub.videoTitle}
                          </h3>
                          <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1">
                              <Globe className="w-3 h-3" />
                              {sub.language?.toUpperCase()}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Subtitles className="w-3 h-3" />
                              {sub.lines.length} {t("linesWord")}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {formatDate(sub.updatedAt, language)}
                            </span>
                            {sub.author && <span className="break-all">{t("sharedBy")} {sub.author}</span>}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1 shrink-0">
                          <select
                            value=""
                            onChange={(e) => handleExport(sub, e.target.value as ExportFormat)}
                            aria-label={`${t("exportAs")}: ${sub.videoTitle}`}
                            className="px-2 py-1.5 rounded-lg text-xs font-medium text-slate-500 bg-transparent hover:text-primary hover:bg-primary-50 transition-all cursor-pointer"
                          >
                            <option value="" disabled>{t("exportAs")}</option>
                            {EXPORT_FORMATS.map((format) => (
                              <option key={format} value={format}>
                                {exportFormats.includes(format) ? format : `${format} (${PLAN_NAMES.pro})`}
                              </option>
                            ))}
                          </select>
                          <button
                            onClick={() => setHandoff(sub)}
                            aria-label={`${t("acHandoff")}: ${sub.videoTitle}`}
                            className="p-2 rounded-lg text-slate-400 hover:text-primary hover:bg-primary-50 transition-all"
                            title={t("acHandoff")}
                          >
                            <Bot className="w-4 h-4" />
                          </button>
                          {canShare && sub.inWorkspace && (
                            <button
                              onClick={() => handleShare(sub, true)}
                              className={`p-2 rounded-lg hover:text-primary hover:bg-primary-50 transition-all ${sub.shareToken ? "text-primary" : "text-slate-400"}`}
                              title={t("shareCreate")}
                            >
                              <Link2 className="w-4 h-4" />
                            </button>
                          )}
                          {canShare && sub.inWorkspace && sub.shareToken && (
                            <button
                              onClick={() => handleShare(sub, false)}
                              className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 transition-all"
                              title={t("shareStop")}
                            >
                              <Link2Off className="w-4 h-4" />
                            </button>
                          )}
                          {sub.videoUrl && (
                            <a
                              href={sub.videoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-2 rounded-lg text-slate-400 hover:text-primary hover:bg-primary-50 transition-all"
                              title={t("openVideo")}
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          )}
                          {sub.canDelete && <button
                            onClick={() => handleDelete(sub.id)}
                            disabled={deletingId === sub.id}
                            className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 transition-all disabled:opacity-50"
                            title={t("deleteSubtitle")}
                          >
                            {deletingId === sub.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Trash2 className="w-4 h-4" />
                            )}
                          </button>}
                          <button
                            onClick={() => setExpandedId(expandedId === sub.id ? null : sub.id)}
                            aria-label="Mostra o nascondi le righe"
                            aria-expanded={expandedId === sub.id}
                            className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-all"
                          >
                            {expandedId === sub.id ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {expandedId === sub.id && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      className="mt-4 pt-4 border-t border-slate-50"
                    >
                      <div className="bg-stone-50 rounded-xl p-4 max-h-80 overflow-y-auto">
                        {sub.lines.map((line, li) => (
                          <div
                            key={li}
                            className="flex gap-3 py-2 border-b border-slate-100 last:border-0 text-sm"
                          >
                            <span className="text-slate-400 font-mono text-xs w-8 shrink-0 pt-0.5">
                              {li + 1}
                            </span>
                            <span className="text-slate-700">{line.text}</span>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
      {handoff && <AgentHandoffDialog subtitle={handoff} onClose={() => setHandoff(null)} />}
      <Footer />
    </div>
  );
}
