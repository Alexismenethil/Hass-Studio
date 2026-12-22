import type { NextConfig } from "next";

/** What a page here may never do, or have done to it. The only players let in are the ones a tree's owner can choose. */
const GUARD = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  {
    key: "Content-Security-Policy",
    value:
      "frame-ancestors 'none'; frame-src https://www.youtube-nocookie.com https://open.spotify.com; object-src 'none'; base-uri 'self'; form-action 'self'",
  },
];

const config: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  // The pictures and the type that the previews are put together from are read from the disk.
  outputFileTracingIncludes: { "/\\[slug\\]/foto.jpg": ["./og/**/*"] },
  async headers() {
    return [
      { source: "/:path*", headers: GUARD },
      // The songs seldom change.
      { source: "/music/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=31536000" }] },
    ];
  },
};

export default config;
