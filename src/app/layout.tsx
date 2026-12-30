import type { Metadata, Viewport } from "next";
import { JetBrains_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";
import AuthProvider from "@/components/AuthProvider";
import { LanguageProvider } from "@/contexts/LanguageContext";
import type { ReactNode } from "react";

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "CaptionBoost - AI YouTube Subtitles",
    template: "%s | CaptionBoost",
  },
  description:
    "Scopri video YouTube senza barriere linguistiche con sottotitoli AI generati in tempo reale. Traduzione istantanea, aspetto personalizzabile, privacy-first.",
  keywords: [
    "YouTube",
    "subtitles",
    "AI",
    "translation",
    "subtitle",
    "artificial intelligence",
    "video",
    "languages",
  ],
  authors: [{ name: "CaptionBoost Team" }],
  creator: "CaptionBoost",
  publisher: "CaptionBoost",
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: "/captionboost.png",
    shortcut: "/captionboost.png",
    apple: "/captionboost.png",
  },
  openGraph: {
    title: "CaptionBoost - AI YouTube Subtitles",
    description:
      "Scopri video YouTube senza barriere linguistiche con sottotitoli AI generati in tempo reale.",
    url: "https://captionboost.vercel.app",
    siteName: "CaptionBoost",
    type: "website",
    images: [
      {
        url: "/captionboost-og.png",
        width: 1200,
        height: 630,
        alt: "CaptionBoost AI YouTube Subtitles",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "CaptionBoost - AI YouTube Subtitles",
    description:
      "Scopri video YouTube senza barriere linguistiche con sottotitoli AI generati in tempo reale.",
    images: ["/captionboost-og.png"],
  },
  metadataBase: new URL("https://captionboost.vercel.app"),
  // Relativo: ogni pagina indica se stessa, non la home
  alternates: { canonical: "./" },
  applicationName: "CaptionBoost",
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#4C94FF",
  colorScheme: "light",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="it"
      data-scroll-behavior="smooth"
      className={`${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-mono">
        <LanguageProvider>
          <AuthProvider>{children}</AuthProvider>
        </LanguageProvider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
