import Link from "next/link";

const features = [
  ["▶", "Video Tutorials", "100+ lessons"],
  ["▤", "PDF Guides", "Step-by-step"],
  ["↓", "Video Downloads", "Where available"],
  ["∞", "Lifetime Access", "Learn anytime"]
];

const categories = [
  { title: "AI Movie Creation", desc: "Create cinematic AI movies and scenes.", image: "https://images.unsplash.com/photo-1485846234645-a62644f84728?w=600" },
  { title: "Character Consistency", desc: "Keep the same face across scenes.", image: "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=600" },
  { title: "AI Video Generation", desc: "Master Veo, Kling and other AI tools.", image: "https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=600" },
  { title: "AI Video Editing", desc: "Professional editing and effects.", image: "https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?w=600" },
  { title: "AI Commercials", desc: "Create professional video adverts.", image: "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=600" },
  { title: "AI Filmmaking", desc: "Storyboarding, prompts and production.", image: "https://images.unsplash.com/photo-1478720568477-152d9b164e26?w=600" }
];

const courses = [
  { title: "AI Movie Magic", desc: "Create blockbuster movies using AI.", price: "₦25,960", tag: "Best Seller", tagIcon: "trophy", rating: "4.9 (2.5k reviews)", image: "https://images.unsplash.com/photo-1485846234645-a62644f84728?w=800" },
  { title: "AI Video Mastery", desc: "Master professional AI video creation.", price: "₦30,600", tag: "Popular", tagIcon: "flame", rating: "4.9 (1.8k reviews)", image: "https://images.unsplash.com/photo-1440404653325-ab127d49abc1?w=800" },
  { title: "Complete AI Video Bundle", desc: "All essential tutorials in one package.", price: "₦300,000", tag: "Best Value", tagIcon: "gem", rating: "4.9 (3.2k reviews)", image: "https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=800" }
];

const TAG_ICONS = {
  trophy: "M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v1a3 3 0 0 0 4 2.8M16 6h4v1a3 3 0 0 1-4 2.8M12 13v4M8 21h8M10 17h4",
  flame: "M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z",
  gem: "M6 4h12l4 5-10 12L2 9zM2 9h20M9 4l3 5 3-5M12 9v12"
};

function TagIcon({ name }) {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={TAG_ICONS[name]} />
    </svg>
  );
}

const plans = [
  { name: "Starter Plan", price: "₦15,950", items: ["Video + PDF", "Lifetime access"], cta: "Buy Now", featured: false },
  { name: "Complete Course", price: "₦25,960", items: ["Full course + resources", "Lifetime access"], cta: "Get Started", featured: true },
  { name: "Premium Bundle", price: "₦300,000", items: ["All courses + bonuses", "Lifetime access"], cta: "Buy Now", featured: false }
];

export default function Home() {
  return (
    <div className="site">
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
          <Link href="/dashboard" className="btn btn-outline">Sign In</Link>
          <Link href="/dashboard" className="btn btn-primary">Get Started</Link>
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
          <div className="section-heading">
            <div>
              <span className="section-label">EXPLORE</span>
              <h2>Explore AI Tutorial Categories</h2>
            </div>
            <a href="#courses">View all categories →</a>
          </div>

          <div className="photo-grid">
            {categories.map((c) => (
              <a href="#courses" className="photo-card" key={c.title}>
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
          <div className="section-heading">
            <div>
              <span className="section-label">START LEARNING</span>
              <h2>Featured Courses</h2>
            </div>
            <a href="#pricing">View all courses →</a>
          </div>

          <div className="course-grid">
            {courses.map((course) => (
              <article className="course-card" key={course.title}>
                <div className="course-image">
                  <img src={course.image} alt={course.title} />
                  <span className="course-tag"><TagIcon name={course.tagIcon} />{course.tag}</span>
                  <span className="course-doc" aria-hidden="true">▤</span>
                  <span className="play-button">▶</span>
                </div>
                <div className="course-info">
                  <h3>{course.title}</h3>
                  <p>{course.desc}</p>
                  <div className="course-rating"><span>★</span> {course.rating}</div>
                  <div className="course-bottom">
                    <strong>{course.price}</strong>
                    <Link href="/dashboard" className="btn btn-primary">Buy Now →</Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="section triple" id="pricing">
          <div className="panel" id="about">
            <h3>What Our Students Say</h3>
            <blockquote>
              “This platform is a game changer! The tutorials are easy to follow
              and the downloads are super fast.”
            </blockquote>
            <div className="quote-author">
              <span className="avatar">E</span>
              <div><strong>Student Testimonial</strong><small>★★★★★ · Placeholder</small></div>
            </div>
          </div>

          <div className="panel">
            <h3>Simple, Transparent Pricing</h3>
            <div className="mini-plans">
              {plans.map((p) => (
                <div className={p.featured ? "mini-plan featured-price" : "mini-plan"} key={p.name}>
                  {p.featured && <span className="popular-label">MOST POPULAR</span>}
                  <small>{p.name}</small>
                  <h4>{p.price}</h4>
                  <ul>{p.items.map((i) => <li key={i}>✓ {i}</li>)}</ul>
                  <Link href="/dashboard" className={p.featured ? "btn btn-primary" : "btn btn-outline"}>{p.cta}</Link>
                </div>
              ))}
            </div>
          </div>

          <div className="panel cta-panel">
            <img className="cta-rocket" src="/rocket.png" alt="" width="96" height="96" />
            <h3>Start Your AI Journey Right Now!</h3>
            <p>Join creators, filmmakers and entrepreneurs using AI.</p>
            <Link href="/dashboard" className="btn btn-primary">Get Started Today →</Link>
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
