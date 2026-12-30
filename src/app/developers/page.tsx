"use client";

import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import DeveloperSettings from "@/components/DeveloperSettings";
import { useLanguage } from "@/contexts/LanguageContext";

const BASE = "https://captionboost.vercel.app/api/v1";

const EXAMPLES = [
  {
    title: "devDocTranslate",
    text: "devDocTranslateText",
    code: `curl -X POST ${BASE}/translate \\
  -H "Authorization: Bearer cb_..." \\
  -H "Content-Type: application/json" \\
  -d '{"videoId": "jNQXAC9IVRw", "targetLanguage": "it"}'

{"id": "...", "videoId": "jNQXAC9IVRw", "language": "it", "complete": true,
 "lines": [{"start": 1.2, "end": 3.36, "text": "..."}]}`,
  },
  {
    title: "devDocList",
    text: "devDocListText",
    code: `curl ${BASE}/subtitles -H "Authorization: Bearer cb_..."`,
  },
  {
    title: "devDocExport",
    text: "devDocExportText",
    code: `curl "${BASE}/subtitles/ID?format=vtt" -H "Authorization: Bearer cb_..."`,
  },
  {
    title: "devDocWebhook",
    text: "devDocWebhookText",
    code: `POST /webhook
X-CaptionBoost-Timestamp: 1767100000
X-CaptionBoost-Signature: sha256=HMAC_SHA256(secret, timestamp + "." + body)

{"id": "...", "event": "subtitles.saved", "createdAt": "...",
 "data": {"id": "...", "videoId": "...", "videoTitle": "...",
          "language": "it", "lineCount": 6, "updatedAt": "..."}}`,
  },
];

export default function DevelopersPage() {
  const { t } = useLanguage();
  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 sm:pt-28 pb-16">
        <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">{t("devTitle")}</h1>
        <p className="text-slate-500 mt-2 mb-8">{t("devIntro")}</p>

        <DeveloperSettings />

        {EXAMPLES.map(({ title, text, code }) => (
          <section key={title} className="mt-10">
            <h2 className="text-xl font-bold text-slate-900">{t(title)}</h2>
            <p className="text-sm text-slate-600 mt-1 leading-relaxed">{t(text)}</p>
            <pre
              tabIndex={0}
              className="mt-3 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono overflow-x-auto"
            >
              {code}
            </pre>
          </section>
        ))}
      </main>
      <Footer />
    </div>
  );
}
