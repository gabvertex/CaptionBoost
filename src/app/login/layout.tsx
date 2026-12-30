import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Accedi",
  description: "Accedi al tuo account CaptionBoost per utilizzare i sottotitoli AI sui video YouTube.",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
