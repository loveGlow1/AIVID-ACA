import Link from "next/link";
import TagIcon from "@/components/TagIcon";

export default function PricingSection({planCards, asH1 = false }) {
  return (
        <section className="section pr-section" id="pricing">
          <div className="pr-glow" aria-hidden="true" />
          <div className="pr-heading" data-reveal>
            {asH1 ? <h1>Simple, Transparent Pricing</h1> : <h2>Simple, Transparent Pricing</h2>}
            <p>Choose the perfect plan to master AI video generation and storytelling</p>
          </div>

          <div className="pr-grid">
            {planCards.map((p, i) => (
              <div className={p.featured ? "pr-card featured" : "pr-card"} key={p.name} data-reveal style={{ "--d": `${i * 140}ms` }}>
                {p.featured && <span className="pr-badge">MOST POPULAR</span>}
                <div className={p.icon ? "pr-title" : "pr-title center"}>
                  {p.icon && <span className="pr-icon"><TagIcon name={p.icon} size={20} /></span>}
                  <h3>{p.name}</h3>
                </div>
                <div className={p.featured ? "pr-price center" : "pr-price"}>{p.price}</div>
                <p className={p.featured ? "pr-caption center" : "pr-caption"}>{p.caption}</p>
                <hr />
                <ul className="pr-list">
                  {p.items.map((i) => (
                    <li key={i}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>
                      <span>{i}</span>
                    </li>
                  ))}
                </ul>
                {p.href
                  ? <Link href={p.href} className={p.featured ? "btn btn-primary pr-btn" : "btn btn-outline pr-btn"}>Enrol Now</Link>
                  : <span className={p.featured ? "btn btn-primary pr-btn soon-solid" : "btn btn-outline pr-btn soon"}>Currently unavailable</span>}
              </div>
            ))}
          </div>
        </section>
  );
}
