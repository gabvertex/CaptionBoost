import type { Metadata } from "next";
import Home from "@/app/page";
import { LanguageProvider } from "@/contexts/LanguageContext";

const title = "CaptionBoost - Sottotitoli AI per YouTube in italiano";
const description =
  "Traduci in italiano i sottotitoli dei video YouTube con l'AI, direttamente nel player. Estensione per Chrome con 20 lingue ed esportazione. Inizia gratis.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  openGraph: {
    title,
    description,
    url: "/it",
    siteName: "CaptionBoost",
    locale: "it_IT",
    type: "website",
    images: ["/captionboost-og.png"],
  },
  twitter: { card: "summary", title, description, images: ["/captionboost-og.png"] },
};

/** Pagina iniziale sempre in italiano: "/" arriva ai motori di ricerca in inglese. */
export default function ItalianHome() {
  return (
    <div lang="it">
      <LanguageProvider fixed="it">
        <Home />
      </LanguageProvider>
    </div>
  );
}
