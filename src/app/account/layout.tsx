import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "I miei sottotitoli",
  description: "Gestisci tutti i sottotitoli salvati dai tuoi video YouTube.",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
