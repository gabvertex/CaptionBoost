import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "API and webhooks",
  description: "Translate and export YouTube subtitles from your own software with the CaptionBoost API.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
