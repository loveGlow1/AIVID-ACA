import { publicClient } from "@/lib/supabase/public";
import { naira } from "@/lib/academy";

export async function loadCatalogue() {
  const sb = publicClient();
  if (!sb) return { packages: {}, slugs: {} };
  const [pk, co, pc] = await Promise.all([
    sb.from("academy_packages").select("id,title,price_ngn,scope").eq("published", true),
    sb.from("academy_courses").select("title,slug").eq("published", true),
    sb.from("academy_package_courses").select("package_id")
  ]);
  const linked = new Set((pc.data || []).map((r) => r.package_id));
  const hasCourses = (co.data || []).length > 0;
  const packages = {};
  // a plan with no course behind it is treated as unavailable, so nobody can pay for nothing
  (pk.data || []).filter((p) => (p.scope === "all" ? hasCourses : linked.has(p.id)))
    .forEach((p) => (packages[p.title.trim().toLowerCase()] = p));
  const slugs = {};
  (co.data || []).forEach((c) => (slugs[c.title.trim().toLowerCase()] = c.slug));
  return { packages, slugs };
}

const plans = [
  {
    name: "Discovery Plan", price: 5000, featured: false, icon: "compass", caption: "One-time payment · 3 viewing days",
    items: ["Core AI video fundamentals: how the tools work, prompts and your first videos", "3 viewing days, to use any time within 30 days"]
  },
  {
    name: "Starter Plan", price: 15950, featured: false, icon: "bolt", caption: "One-time payment · 31-day pass",
    items: ["The AI Movie Starter course: create cinematic AI movies (Video + PDF)", "31 days access"]
  },
  {
    name: "Complete Course", price: 30600, featured: true, icon: null, caption: "Best value · 31-day pass",
    items: ["Full access to AI Movie Starter & AI Video Mastery + resources", "31 days access"]
  },
  {
    name: "Premium Bundle", price: 300000, featured: false, icon: "gem", caption: "One-time payment · lifetime access",
    items: [
      "Everything in Complete Course + the Complete AI Video Bundle",
      "Bonuses, templates & priority support",
      "Lifetime access (instead of 31 days)"
    ]
  }
];


/** Plans with the live price and checkout link from the database (when the matching package is on sale). */
export function buildPlanCards(live) {
  return plans.map((p) => {
    const pkg = live[p.name.toLowerCase()];
    return { ...p, price: naira(pkg ? pkg.price_ngn : p.price), href: pkg ? `/checkout?kind=package&id=${pkg.id}` : null };
  });
}
