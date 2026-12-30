import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "API e webhook",
  description: "Traduci ed esporta sottotitoli dai tuoi programmi con le API di CaptionBoost.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
