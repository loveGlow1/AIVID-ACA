import React from "react";

const categories = [
  { title: "AI Movie Creation", desc: "Create cinematic AI movies and scenes.", icon: "🎬", count: "12 tutorials" },
  { title: "Character Consistency", desc: "Keep the same face across scenes.", icon: "👤", count: "8 tutorials" },
  { title: "AI Video Generation", desc: "Master Veo, Kling and other AI tools.", icon: "✨", count: "15 tutorials" },
  { title: "AI Video Editing", desc: "Professional editing and effects.", icon: "🎞️", count: "10 tutorials" },
  { title: "AI Commercials", desc: "Create professional video adverts.", icon: "🚘", count: "7 tutorials" },
  { title: "AI Filmmaking", desc: "Storyboarding, prompts and production.", icon: "🎥", count: "9 tutorials" }
];

const courses = [
  {
    title: "AI Movie Magic",
    desc: "Create blockbuster movies using AI.",
    price: "₦15,000",
    category: "AI Movie Creation",
    image: "https://images.unsplash.com/photo-1485846234645-a62644f84728?w=800"
  },
  {
    title: "AI Video Mastery",
    desc: "Master professional AI video creation.",
    price: "₦15,000",
    category: "Video Generation",
    image: "https://images.unsplash.com/photo-1536240478700-b869070f9279?w=800"
  },
  {
    title: "Complete AI Video Bundle",
    desc: "All essential tutorials in one package.",
    price: "₦35,000",
    category: "Premium Bundle",
    image: "https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=800"
  }
];

export default function LandingPage() {
  return (
    <div className="site">

      <header className="navbar">
        <a href="/" className="brand">
          <span className="brand-icon">▶</span>
          <span>AI VIDEO<br />ACADEMY</span>
        </a>

        <nav className="nav-links">
          <a className="active" href="/">Home</a>
          <a href="#courses">Courses</a>
          <a href="/dashboard">My Library</a>
          <a href="#pricing">Pricing</a>
          <a href="#about">About</a>
          <a href="#footer">Support</a>
        </nav>

        <div className="nav-actions">
          <a href="/dashboard" className="btn btn-outline">Sign In</a>
          <a href="/dashboard" className="btn btn-primary">Get Started</a>
        </div>
      </header>

      <main>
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

            <div className="hero-features">
              <span>▶ Video Tutorials</span>
              <span>▤ PDF Guides</span>
              <span>↓ Video Downloads</span>
            </div>

            <div className="hero-buttons">
              <a href="#courses" className="btn btn-primary">
                Browse Courses →
              </a>
              <a href="#courses" className="btn btn-outline">
                ▶ Explore Tutorials
              </a>
            </div>

            <div className="hero-trust">
              <span>★★★★★</span>
              Join creators learning the future of video.
            </div>
          </div>

          <div className="hero-visual">
            <div className="hero-glow" />
            <img
              src="https://images.unsplash.com/photo-1535223289827-42f1e9919769?w=1200"
              alt="Futuristic digital creative production"
            />
            <div className="floating-card">
              <span className="live-dot" />
              PREMIUM VIDEO LESSONS
              <strong>Learn. Create. Inspire.</strong>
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

          <div className="category-grid">
            {categories.map((item) => (
              <a href="#courses" className="category-card" key={item.title}>
                <span className="category-icon">{item.icon}</span>
                <h3>{item.title}</h3>
                <p>{item.desc}</p>
                <small>{item.count} →</small>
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
            <a href="#pricing">Explore all courses →</a>
          </div>

          <div className="course-grid">
            {courses.map((course, index) => (
              <article className="course-card" key={course.title}>
                <div className="course-image">
                  <img src={course.image} alt={course.title} />
                  <span className="course-tag">
                    {index === 2 ? "BEST VALUE" : "POPULAR"}
                  </span>
                  <span className="play-button">▶</span>
                </div>

                <div className="course-info">
                  <small>{course.category}</small>
                  <h3>{course.title}</h3>
                  <p>{course.desc}</p>

                  <div className="course-bottom">
                    <strong>{course.price}</strong>
                    <a href="/dashboard" className="btn btn-primary">
                      View Course →
                    </a>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="learning-banner" id="about">
          <div>
            <span className="section-label">YOUR CREATIVE JOURNEY STARTS HERE</span>
            <h2>Turn Your Ideas Into<br /><span>Professional AI Videos.</span></h2>
            <p>
              Learn practical techniques, access downloadable resources
              and develop the skills to create amazing AI content.
            </p>
            <a href="#courses" className="btn btn-primary">Start Learning →</a>
          </div>
          <div className="banner-icon">✦</div>
        </section>

        <section className="section pricing-section" id="pricing">
          <div className="section-heading">
            <div>
              <span className="section-label">SIMPLE PRICING</span>
              <h2>Choose Your Learning Plan</h2>
            </div>
          </div>

          <div className="pricing-grid">
            <div className="price-card">
              <h3>Individual Tutorial</h3>
              <h2>₦5,000</h2>
              <p>One tutorial of your choice.</p>
              <ul>
                <li>✓ Video lessons</li>
                <li>✓ PDF learning guide</li>
                <li>✓ Lifetime access</li>
              </ul>
              <a href="/dashboard" className="btn btn-outline">Get Started</a>
            </div>

            <div className="price-card featured-price">
              <span className="popular-label">MOST POPULAR</span>
              <h3>Complete Course</h3>
              <h2>₦15,000</h2>
              <p>Full course and resources.</p>
              <ul>
                <li>✓ All course video lessons</li>
                <li>✓ Downloadable PDF guides</li>
                <li>✓ Lifetime access</li>
              </ul>
              <a href="/dashboard" className="btn btn-primary">Get Started</a>
            </div>

            <div className="price-card">
              <h3>Premium Bundle</h3>
              <h2>₦35,000</h2>
              <p>Multiple tutorials in one package.</p>
              <ul>
                <li>✓ Multiple video courses</li>
                <li>✓ All available PDF guides</li>
                <li>✓ Lifetime access</li>
              </ul>
              <a href="/dashboard" className="btn btn-outline">Get Started</a>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer" id="footer">
        <div className="brand">
          <span className="brand-icon">▶</span>
          <span>AI VIDEO ACADEMY</span>
        </div>
        <p>Learn. Create. Inspire.</p>
        <div className="footer-links">
          <a href="#courses">Courses</a>
          <a href="/dashboard">My Library</a>
          <a href="#pricing">Pricing</a>
          <a href="#about">About</a>
        </div>
        <small>© 2026 AI Video Academy. All rights reserved.</small>
      </footer>

    </div>
  );
}
