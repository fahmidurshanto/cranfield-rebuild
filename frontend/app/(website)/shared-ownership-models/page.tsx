import type { Metadata } from "next";
import { GroupIndexPage } from "@/components/website/blocks";
import { GROUPS } from "@/lib/website-content";

const group = GROUPS.find((g) => g.key === "shared-ownership-models")!;

export const metadata: Metadata = {
  title: group.title,
  description: group.intro[0],
};

export default function SharedOwnershipModelsPage() {
  return <GroupIndexPage group={group} />;
}
