import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Old static-site URLs keep working: every *.html address from the
  // previous website redirects to its clean-URL replacement.
  async redirects() {
    return [
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/overview.html", destination: "/overview", permanent: true },
      { source: "/contact.html", destination: "/contact", permanent: true },
      // service.html was an unlinked template leftover (lorem ipsum);
      // send it to the real services index instead of reproducing it.
      { source: "/service.html", destination: "/services", permanent: true },
      {
        source: "/services/:slug.html",
        destination: "/services/:slug",
        permanent: true,
      },
      {
        source: "/finance/:slug.html",
        destination: "/finance/:slug",
        permanent: true,
      },
      {
        source: "/shared-ownership-models/:slug.html",
        destination: "/shared-ownership-models/:slug",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
