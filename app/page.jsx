import Link from "next/link";
import { publicClient } from "@/lib/supabase/public";
import { naira } from "@/lib/academy";
import { loadCatalogue, buildPlanCards } from "@/lib/plans";
import TagIcon from "@/components/TagIcon";
import PricingSection from "@/components/PricingSection";
import Motion from "@/components/Motion";
import { supportMailto } from "@/lib/support";
import MotionThumb from "@/components/MotionThumb";

export const revalidate = 60; // refresh published courses/packages every minute

// Prices and buy links come from the published packages in the database (matched by title),
// so the price a visitor sees is always the price Paystack charges.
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
  { title: "AI Video Discovery", desc: "The fundamentals of AI video: tools, prompts and your first videos.", tier: "Discovery Plan", tag: "Best Seller", tagIcon: "trophy", image: "https://images.unsplash.com/photo-1485846234645-a62644f84728?w=800" },
  { title: "AI Video Mastery", desc: "Master professional AI video creation.", tier: "Complete Course", tag: "Popular", tagIcon: "flame", image: "https://images.unsplash.com/photo-1440404653325-ab127d49abc1?w=800" },
  { title: "Complete AI Video Bundle", desc: "All essential tutorials in one package.", tier: "Premium Bundle", tag: "Best Value", tagIcon: "gem", image: "https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=800" }
];

export default async function Home() {
  const { packages: live, slugs } = await loadCatalogue();
  const planCards = buildPlanCards(live);

  return (
    <div className="site">
      <Motion />
      <header className="navbar">
        <Link href="/" className="brand">
          <span className="brand-icon">▶</span>
          <span>Learn Stark AI<br />Video Academy</span>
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
              <a href="#courses" className="btn btn-primary">Browse Courses <span className="arr">→</span></a>
              <a href="#courses" className="btn btn-outline"><span className="ico">▶</span> Watch Free Preview</a>
            </div>
          </div>

          <div className="hero-visual">
            <div className="hero-glow" />
            <img
              src="/hero.jpg"
              alt="AI-generated hero: two creators and a chrome robot beside a clapperboard reading Create, Edit, Inspire"
            />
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
                <MotionThumb src={c.image} alt={c.title} shape="tall" delay={i * 1.5} />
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
                <Link className="card-cover" href={slugs[course.title.toLowerCase()] ? `/courses/${slugs[course.title.toLowerCase()]}` : "#pricing"} aria-label={`Open ${course.title}`} tabIndex={-1} />
                <div className="course-image">
                  <MotionThumb src={course.image} alt={course.title} shape="wide" delay={i * 2} />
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

        <PricingSection planCards={planCards} />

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
              <a href="#pricing" className="btn btn-primary">Get Started Today <span className="arr">→</span></a>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer-wide" id="footer">
        <div className="footer-cols">
          <div>
            <div className="brand">
              <span className="brand-icon">▶</span>
              <span>Learn Stark AI<br />Video Academy</span>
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
            <a href={supportMailto({ subject: "Learn Stark AI Video Academy enquiry" })}>Contact Us</a>
            <Link href="/terms">Terms of Service</Link>
            <Link href="/privacy">Privacy Policy</Link>
            <Link href="/refunds">Refund Policy</Link>
          </div>
          <div>
            <h4>Get latest tutorials &amp; updates</h4>
            <form className="newsletter" action="#">
              <input type="email" placeholder="Enter your email" aria-label="Email" />
              <button type="button" className="btn btn-primary">Subscribe</button>
            </form>
          </div>
        </div>
        <small>© 2026 Learn Stark AI Video Academy. All rights reserved.</small>
      </footer>
    </div>
  );
}
