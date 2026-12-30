import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Registrati",
  description: "Crea un account CaptionBoost per iniziare a usare i sottotitoli AI sui video YouTube.",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
