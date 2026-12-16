import Link from "next/link";
import { loadCatalogue, buildPlanCards } from "@/lib/plans";
import PricingSection from "@/components/PricingSection";
import Motion from "@/components/Motion";
import Brand from "@/components/Logo";

export const revalidate = 60;
export const metadata = { title: "Plans & pricing — Learn Stark AI Video Academy" };

// Pricing for everyone, including signed-in students who want to renew or upgrade.
export default async function Plans() {
  const { packages: live } = await loadCatalogue();
  const planCards = buildPlanCards(live);
  return (
    <div className="site">
      <Motion />
      <header className="navbar">
        <Link href="/dashboard" className="brand">
          <Brand />
        </Link>
        <nav className="nav-links">
          <Link href="/dashboard">My Library</Link>
        </nav>
        <div className="nav-actions">
          <Link href="/dashboard" className="btn btn-outline">Back to dashboard</Link>
        </div>
      </header>
      <main>
        <PricingSection planCards={planCards} asH1 />
      </main>
    </div>
  );
}
