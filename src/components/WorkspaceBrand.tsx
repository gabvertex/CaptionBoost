"use client";

import { useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { FIELD, PRIMARY } from "@/lib/api-client";
import type { UserWorkspace } from "@/lib/types";

const DEFAULT_COLOR = "#4c94ff";
const MAX_SIDE = 320;

/** Riduce il logo a 320 px: finisce nel database e in ogni pagina condivisa. */
async function readLogo(file: File): Promise<string> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/webp", 0.9);
}

interface Brand {
  name: string;
  brandColor: string | null;
  brandLogo: string | null;
}

export default function WorkspaceBrand({
  workspace,
  busy,
  onSave,
}: {
  workspace: UserWorkspace;
  busy: boolean;
  onSave: (brand: Brand) => void;
}) {
  const { t } = useLanguage();
  const [name, setName] = useState(workspace.name);
  const [color, setColor] = useState(workspace.brandColor || DEFAULT_COLOR);
  const [logo, setLogo] = useState(workspace.brandLogo);
  const [logoError, setLogoError] = useState(false);

  return (
    <form
      className="rounded-2xl border border-slate-100 shadow-sm p-6"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ name, brandColor: color, brandLogo: logo });
      }}
    >
      <h2 className="font-bold text-slate-900">{t("wsBrandTitle")}</h2>
      <p className="text-sm text-slate-600 mt-1">{t("wsBrandNote")}</p>
      <div className="grid sm:grid-cols-2 gap-4 mt-4 text-sm">
        <label className="text-slate-600">
          {t("wsBrandName")}
          <input
            required
            minLength={2}
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={`${FIELD} block w-full mt-1`}
          />
        </label>
        <label className="text-slate-600">
          {t("wsBrandColor")}
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="block h-10 w-20 mt-1 rounded-lg border border-slate-200 cursor-pointer"
          />
        </label>
        <label className="text-slate-600 sm:col-span-2">
          {t("wsBrandLogo")}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="block mt-1 max-w-full file:mr-3 file:px-4 file:py-2 file:rounded-xl file:border file:border-slate-200 file:bg-white file:font-semibold file:text-slate-700 file:cursor-pointer"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              try {
                setLogo(await readLogo(file));
                setLogoError(false);
              } catch {
                setLogoError(true);
              }
            }}
          />
        </label>
      </div>
      {logoError && (
        <p role="alert" className="text-sm text-rose-700 mt-2">
          {t("Logo non valido: usa un file PNG, JPEG o WebP.")}
        </p>
      )}
      {logo && (
        <div className="flex items-center gap-4 mt-4">
          {/* eslint-disable-next-line @next/next/no-img-element -- immagine incorporata, niente da ottimizzare */}
          <img src={logo} alt={t("wsBrandLogo")} className="h-12 max-w-40 object-contain" />
          <button type="button" className="text-sm text-rose-600 font-semibold hover:underline" onClick={() => setLogo(null)}>
            {t("wsRemove")}
          </button>
        </div>
      )}
      <button type="submit" disabled={busy} className={`${PRIMARY} mt-4`}>
        {t("wsBrandSave")}
      </button>
    </form>
  );
}
