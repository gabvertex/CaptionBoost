import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SharedSubtitle from "@/components/SharedSubtitle";
import { findSharedSubtitle } from "@/lib/workspace";

export const dynamic = "force-dynamic";

const load = cache(async (token: string) =>
  /^[\w-]{32}$/.test(token) ? findSharedSubtitle(token) : null
);

type Props = { params: Promise<{ token: string }> };

// La pagina è dell'agenzia: niente nome, icona o anteprime di CaptionBoost.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const shared = await load((await params).token);
  if (!shared) return {};
  const { subtitle, brand } = shared;
  const title = `${subtitle.videoTitle} | ${brand.name}`;
  return {
    title: { absolute: title },
    description: subtitle.videoTitle,
    keywords: null,
    authors: null,
    creator: brand.name,
    publisher: brand.name,
    applicationName: brand.name,
    icons: { icon: brand.logo || "data:," },
    openGraph: { title, siteName: brand.name, images: [subtitle.thumbnail] },
    twitter: { card: "summary_large_image", title, images: [subtitle.thumbnail] },
    alternates: null,
    robots: { index: false, follow: false },
    referrer: "strict-origin",
  };
}

export default async function SharedPage({ params }: Props) {
  const shared = await load((await params).token);
  if (!shared) notFound();
  return <SharedSubtitle {...shared} />;
}
