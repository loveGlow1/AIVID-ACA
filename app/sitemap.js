import { publicClient } from "@/lib/supabase/public";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://aivid-aca.vercel.app";
export const revalidate = 3600;

export default async function sitemap() {
  const pages = ["", "/plans", "/terms", "/privacy", "/refunds", "/login"].map((p) => ({ url: `${SITE}${p}`, changeFrequency: "weekly", priority: p === "" ? 1 : 0.6 }));
  try {
    const { data } = await publicClient().from("academy_courses").select("slug, created_at").eq("published", true);
    return [...pages, ...(data || []).map((c) => ({ url: `${SITE}/courses/${c.slug}`, lastModified: c.created_at, changeFrequency: "weekly", priority: 0.8 }))];
  } catch {
    return pages;
  }
}
