import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Plans and pricing",
  description: "Compare CaptionBoost plans: start free, then choose unlimited AI subtitle translations or a team workspace.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
