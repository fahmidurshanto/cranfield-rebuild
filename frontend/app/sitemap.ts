import type { MetadataRoute } from "next";
import { GROUPS, PAGES, pageHref } from "@/lib/website-content";

// Old public domain (from the old site's Customer Login link and support
// email). Confirm the production domain with the client at go-live.
const BASE = "https://cranfieldcommonwealthtrustltd.com";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    "/",
    "/overview",
    ...GROUPS.map((group) => group.href),
    ...PAGES.map((page) => pageHref(page)),
    "/contact",
  ];
  return paths.map((path) => ({
    url: `${BASE}${path === "/" ? "" : path}`,
    changeFrequency: "monthly",
    priority: path === "/" ? 1 : 0.7,
  }));
}
