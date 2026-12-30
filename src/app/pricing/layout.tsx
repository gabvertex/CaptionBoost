import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Piani e prezzi",
  description: "Confronta i piani di CaptionBoost e scegli quello adatto al tuo volume di traduzione.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
