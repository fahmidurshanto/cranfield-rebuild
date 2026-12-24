import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DetailPage } from "@/components/website/blocks";
import { findPage, GROUPS, pagesInGroup } from "@/lib/website-content";

const group = GROUPS.find((g) => g.key === "shared-ownership-models")!;

export function generateStaticParams() {
  return pagesInGroup("shared-ownership-models").map((page) => ({ slug: page.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = findPage("shared-ownership-models", slug);
  if (!page) return {};
  return { title: page.title, description: page.lead };
}

export default async function SharedOwnershipModelsDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = findPage("shared-ownership-models", slug);
  if (!page) notFound();
  return <DetailPage page={page} group={group} />;
}
