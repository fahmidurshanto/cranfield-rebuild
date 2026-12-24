import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Portal routes are private; keep them out of search indexes.
      disallow: [
        "/login",
        "/dashboard",
        "/users",
        "/documents",
        "/login-logs",
        "/signup",
        "/set-password",
      ],
    },
    sitemap: "https://cranfieldcommonwealthtrustltd.com/sitemap.xml",
  };
}
