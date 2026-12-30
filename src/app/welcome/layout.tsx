import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Benvenuto",
  description: "Benvenuto in CaptionBoost! Inizia a usare i sottotitoli AI su YouTube.",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
