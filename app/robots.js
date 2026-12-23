import { AI_CRAWLERS } from "@/lib/bots";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://aivid-aca.vercel.app";

export default function robots() {
  return {
    rules: [
      // AI training and data-harvesting crawlers may not read anything
      { userAgent: AI_CRAWLERS, disallow: "/" },
      // everyone else (search engines) may read the public pages, never the private ones
      { userAgent: "*", allow: "/", disallow: ["/admin", "/dashboard", "/reset-password", "/welcome", "/checkout", "/auth/", "/login", "/signup"] }
    ],
    sitemap: `${SITE}/sitemap.xml`
  };
}
