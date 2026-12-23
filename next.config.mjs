/** @type {import('next').NextConfig} */
const security = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // always use https, and block the page from being framed by other sites, hijacked through <base>, or posting forms elsewhere
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self'" }
];

const nextConfig = {
  async headers() {
    return [
      { source: "/:path*", headers: [...security, { key: "X-Robots-Tag", value: "noai, noimageai" }] },
      // private pages never belong in a search engine
      ...["/dashboard/:path*", "/admin/:path*", "/login", "/signup", "/checkout", "/welcome", "/reset-password", "/auth/:path*"].map((source) => ({
        source, headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, noai, noimageai" }]
      })),
      // the offline helper must always be re-checked so updates reach everyone
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] }
    ];
  }
};
export default nextConfig;
