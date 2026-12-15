import Link from "next/link";
import { publicClient } from "@/lib/supabase/public";
import { naira } from "@/lib/academy";
import Motion from "@/components/Motion";

export const revalidate = 60; // refresh published courses/packages every minute

// Prices and buy links come from the published packages in the database (matched by title),
// so the price a visitor sees is always the price Paystack charges.
async function loadCatalogue() {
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

const features = [
  ["▶", "Video Tutorials", "100+ lessons"],
  ["▤", "PDF Guides", "Step-by-step"],
  ["⏱", "31-Day Access", "Lifetime on Premium"],
  ["✓", "Instant Account", "After payment"]
];

const categories = [
  { title: "AI Movie Creation", desc: "Create cinematic AI movies and scenes.", image: "https://images.unsplash.com/photo-1485846234645-a62644f84728?w=600" },
  { title: "Character Consistency", desc: "Keep the same face across scenes.", image: "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=600" },
  { title: "AI Video Generation", desc: "Master Veo, Kling and other AI tools.", image: "https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=600" },
  { title: "AI Video Editing", desc: "Professional editing and effects.", image: "https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?w=600" },
  { title: "AI Commercials", desc: "Create professional video adverts.", image: "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=600" },
  { title: "AI Filmmaking", desc: "Storyboarding, prompts and production.", image: "https://images.unsplash.com/photo-1478720568477-152d9b164e26?w=600" }
];

// Curriculum showcase only: no prices here. Buying happens in the pricing plans below.
const showcase = [
  { title: "AI Movie Starter", desc: "Create blockbuster movies using AI.", tier: "Starter Plan", tag: "Best Seller", tagIcon: "trophy", image: "https://images.unsplash.com/photo-1485846234645-a62644f84728?w=800" },
  { title: "AI Video Mastery", desc: "Master professional AI video creation.", tier: "Complete Course", tag: "Popular", tagIcon: "flame", image: "https://images.unsplash.com/photo-1440404653325-ab127d49abc1?w=800" },
  { title: "Complete AI Video Bundle", desc: "All essential tutorials in one package.", tier: "Premium Bundle", tag: "Best Value", tagIcon: "gem", image: "https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=800" }
];

const TAG_ICONS = {
  trophy: "M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v1a3 3 0 0 0 4 2.8M16 6h4v1a3 3 0 0 1-4 2.8M12 13v4M8 21h8M10 17h4",
  flame: "M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z",
  gem: "M6 4h12l4 5-10 12L2 9zM2 9h20M9 4l3 5 3-5M12 9v12",
  bolt: "M13 2L4 14h7l-1 8 9-12h-7z",
  compass: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15.5 8.5l-2 5-5 2 2-5z"
};

function TagIcon({ name, size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={TAG_ICONS[name]} />
    </svg>
  );
}

// What each plan unlocks. Prices shown here are the fallback until the matching package is published.
const plans = [
  {
    name: "Discovery Plan", price: 5000, featured: false, icon: "compass", caption: "One-time payment",
    items: ["Core AI video fundamentals: how the tools work, prompts and your first videos", "7 days access"]
  },
  {
    name: "Starter Plan", price: 15950, featured: false, icon: "bolt", caption: "One-time payment",
    items: ["The AI Movie Starter course: create cinematic AI movies (Video + PDF)", "31 days access"]
  },
  {
    name: "Complete Course", price: 30600, featured: true, icon: null, caption: "Best value for creators",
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

export default async function Home() {
  const { packages: live, slugs } = await loadCatalogue();
  const planCards = plans.map((p) => {
    const pkg = live[p.name.toLowerCase()];
    return { ...p, price: naira(pkg ? pkg.price_ngn : p.price), href: pkg ? `/checkout?kind=package&id=${pkg.id}` : null };
  });

  return (
    <div className="site">
      <Motion />
      <header className="navbar">
        <Link href="/" className="brand">
          <span className="brand-icon">▶</span>
          <span>AI Video<br />Academy</span>
        </Link>

        <nav className="nav-links">
          <a className="active" href="#top">Home</a>
          <a href="#courses">Courses</a>
          <Link href="/dashboard">My Library</Link>
          <a href="#pricing">Pricing</a>
          <a href="#about">About</a>
          <a href="#footer">Support</a>
        </nav>

        <div className="nav-actions">
          <Link href="/login" className="btn btn-outline">Sign In</Link>
          <a href="#pricing" className="btn btn-primary">Get Started</a>
        </div>
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero-content">
            <span className="eyebrow">✦ PREMIUM AI LEARNING PLATFORM</span>
            <h1>
              Master <span>AI Video</span><br />
              Creation Today.
            </h1>
            <p>
              Learn how to create stunning AI videos, build cinematic
              stories and grow your brand using the latest AI tools.
            </p>

            <div className="hero-feature-row">
              {features.map(([icon, title, sub]) => (
                <div className="hero-feature" key={title}>
                  <span>{icon}</span>
                  <div><strong>{title}</strong><small>{sub}</small></div>
                </div>
              ))}
            </div>

            <div className="hero-buttons">
              <a href="#courses" className="btn btn-primary">Browse Courses →</a>
              <a href="#courses" className="btn btn-outline">▶ Watch Free Preview</a>
            </div>
          </div>

          <div className="hero-visual">
            <div className="hero-glow" />
            <img
              src="/hero.jpg"
              alt="AI-generated hero: a creator and a chrome robot beside a clapperboard reading Create, Edit, Inspire"
            />
            <div className="floating-card">
              <span className="live-dot" />
              PREMIUM VIDEO LESSONS
              <strong>Create · Edit · Inspire</strong>
            </div>
          </div>
        </section>

        <section className="section" id="categories">
          <div className="section-heading" data-reveal>
            <div>
              <span className="section-label">EXPLORE</span>
              <h2>Explore AI Tutorial Categories</h2>
            </div>
            <a href="#courses">View all categories →</a>
          </div>

          <div className="photo-grid">
            {categories.map((c, i) => (
              <a href="#courses" className="photo-card" key={c.title} data-reveal style={{ "--d": `${i * 70}ms` }}>
                <img src={c.image} alt={c.title} />
                <div className="photo-card-text">
                  <h3>{c.title}</h3>
                  <p>{c.desc}</p>
                </div>
                <span className="photo-play">▶</span>
              </a>
            ))}
          </div>
        </section>

        <section className="section" id="courses">
          <div className="section-heading" data-reveal>
            <div>
              <span className="section-label">CURRICULUM PREVIEW</span>
              <h2>Featured Courses</h2>
            </div>
            <a href="#pricing">See plans &amp; pricing →</a>
          </div>

          <div className="course-grid">
            {showcase.map((course, i) => {
              const tier = planCards.find((x) => x.name === course.tier);
              return (
              <article className="course-card" key={course.title} data-reveal style={{ "--d": `${i * 120}ms` }}>
                <div className="course-image">
                  <img src={course.image} alt={course.title} />
                  <span className="course-tag"><TagIcon name={course.tagIcon} />{course.tag}</span>
                  <span className="course-doc" aria-hidden="true">▤</span>
                  <span className="play-button">▶</span>
                </div>
                <div className="course-info">
                  <h3>{course.title}</h3>
                  <p>{course.desc}</p>
                  <div className="course-bottom">
                    <div className="course-tier">
                      <strong>{tier.price}</strong>
                      <small>Included in {tier.name}</small>
                    </div>
                    <Link href={slugs[course.title.toLowerCase()] ? `/courses/${slugs[course.title.toLowerCase()]}` : "#pricing"} className="btn btn-primary">Preview Curriculum</Link>
                  </div>
                </div>
              </article>
              );
            })}
          </div>
        </section>

        <section className="section pr-section" id="pricing">
          <div className="pr-glow" aria-hidden="true" />
          <div className="pr-heading" data-reveal>
            <h2>Simple, Transparent Pricing</h2>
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

        <section className="section duo" id="about">
          <div className="panel" data-reveal>
            <h3>How It Works</h3>
            <ol className="how-list">
              <li><b>1</b><span>Choose a course or package.</span></li>
              <li><b>2</b><span>Pay securely with Paystack.</span></li>
              <li><b>3</b><span>Your account opens instantly and you can start watching.</span></li>
            </ol>
          </div>

          <div className="panel cta-panel" data-reveal style={{ "--d": "140ms" }}>
            <img className="cta-bg" src="/cta-bg.jpg" alt="" />
            <div className="cta-shade" />
            <div className="cta-content">
              <h3>Start Your AI Journey Right Now!</h3>
              <p>Join creators, filmmakers and entrepreneurs using AI.</p>
              <a href="#pricing" className="btn btn-primary">Get Started Today →</a>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer-wide" id="footer">
        <div className="footer-cols">
          <div>
            <div className="brand">
              <span className="brand-icon">▶</span>
              <span>AI Video<br />Academy</span>
            </div>
            <p className="footer-tag">Learn. Create. Inspire.</p>
          </div>
          <div>
            <h4>Quick Links</h4>
            <a href="#courses">Courses</a>
            <Link href="/dashboard">My Library</Link>
            <a href="#pricing">Pricing</a>
          </div>
          <div>
            <h4>Support</h4>
            <a href="#footer">FAQs</a>
            <a href="#footer">Contact Us</a>
            <a href="#footer">Terms of Service</a>
            <a href="#footer">Privacy Policy</a>
          </div>
          <div>
            <h4>Get latest tutorials &amp; updates</h4>
            <form className="newsletter" action="#">
              <input type="email" placeholder="Enter your email" aria-label="Email" />
              <button type="button" className="btn btn-primary">Subscribe</button>
            </form>
          </div>
        </div>
        <small>© 2026 AI Video Academy. All rights reserved.</small>
      </footer>
    </div>
  );
}
