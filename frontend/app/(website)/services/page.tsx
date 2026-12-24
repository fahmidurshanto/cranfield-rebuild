import type { Metadata } from "next";
import { GroupIndexPage } from "@/components/website/blocks";
import { GROUPS } from "@/lib/website-content";

const group = GROUPS.find((g) => g.key === "services")!;

export const metadata: Metadata = {
  title: group.title,
  description: group.intro[0],
};

export default function ServicesPage() {
  return <GroupIndexPage group={group} />;
}
