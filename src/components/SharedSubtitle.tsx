"use client";

import { useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { SECONDARY } from "@/lib/api-client";
import { downloadSubtitle, EXPORT_FORMATS } from "@/lib/subtitle-export";
import type { SubtitleLine } from "@/lib/types";

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/** Pagina pubblica di un sottotitolo, con il marchio dello spazio di lavoro. */
export default function SharedSubtitle({
  subtitle,
  brand,
}: {
  subtitle: { videoId: string; videoTitle: string; language: string; lines: SubtitleLine[] };
  brand: { name: string; color: string | null; logo: string | null };
}) {
  const { t } = useLanguage();
  const [start, setStart] = useState<number | null>(null);

  return (
    <div className="min-h-screen bg-white border-t-8" style={{ borderColor: brand.color || "#334155" }}>
      <header className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex items-center gap-3">
        {brand.logo && (
          // eslint-disable-next-line @next/next/no-img-element -- immagine incorporata, niente da ottimizzare
          <img src={brand.logo} alt="" className="h-10 max-w-40 object-contain" />
        )}
        <span className="font-bold text-slate-900">{brand.name}</span>
      </header>
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pb-12 grid lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3">
          <iframe
            key={start}
            src={`https://www.youtube-nocookie.com/embed/${subtitle.videoId}?${
              start === null ? "" : `start=${Math.floor(start)}&autoplay=1`
            }`}
            title={subtitle.videoTitle}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            className="w-full aspect-video rounded-2xl bg-slate-100"
          />
          <h1 className="text-xl font-bold text-slate-900 mt-4 break-words">{subtitle.videoTitle}</h1>
          <div className="flex flex-wrap gap-2 mt-4">
            {EXPORT_FORMATS.map((format) => (
              <button
                key={format}
                className={SECONDARY}
                aria-label={`${t("download")} ${format}`}
                onClick={() => downloadSubtitle(subtitle, format)}
              >
                {format}
              </button>
            ))}
          </div>
        </div>
        <ol
          className="lg:col-span-2 max-h-[70vh] overflow-y-auto rounded-2xl border border-slate-100 p-2"
          lang={subtitle.language}
        >
          {subtitle.lines.map((line, i) => (
            <li key={i}>
              <button
                onClick={() => setStart(line.start)}
                className="w-full text-left flex gap-3 px-3 py-2 rounded-lg text-sm hover:bg-slate-50"
              >
                <span className="text-slate-500 tabular-nums shrink-0">{clock(line.start)}</span>
                <span className="text-slate-900">{line.text}</span>
              </button>
            </li>
          ))}
        </ol>
      </main>
    </div>
  );
}
