import Link from "next/link";
import { SUPPORT_EMAIL } from "@/lib/support";
import Brand from "@/components/Logo";
import { COMPANY_NAME, COMPANY_KIND } from "@/lib/company";

export const LEGAL_UPDATED = "16 December 2026";

export default function LegalPage({ title, intro, children }) {
  return (
    <div className="site">
      <header className="navbar">
        <Link href="/" className="brand">
          <Brand />
        </Link>
        <nav className="nav-links">
          <Link href="/">Home</Link>
          <Link href="/#courses">Courses</Link>
          <Link href="/plans">Pricing</Link>
        </nav>
        <div className="nav-actions">
          <Link href="/login" className="btn btn-outline">Sign In</Link>
        </div>
      </header>
      <main className="legal">
        <span className="section-label">LEGAL</span>
        <h1>{title}</h1>
        <p className="legal-meta">Last updated {LEGAL_UPDATED}</p>
        {intro && <p className="legal-intro">{intro}</p>}
        {children}
        <p className="legal-co">Learn Stark AI Video Academy is operated by {COMPANY_NAME}, {COMPANY_KIND}.</p>
        <nav className="legal-links" aria-label="Legal pages">
          <Link href="/terms">Terms of Service</Link>
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/refunds">Refund Policy</Link>
          <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
        </nav>
      </main>
    </div>
  );
}
