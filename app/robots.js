const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://aivid-aca.vercel.app";

export default function robots() {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/dashboard", "/reset-password", "/welcome", "/checkout", "/auth/"] }],
    sitemap: `${SITE}/sitemap.xml`
  };
}
