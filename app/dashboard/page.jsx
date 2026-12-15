"use client";

import React, { useState } from "react";

const myCourses = [
  {
    title: "AI Movie Creation Masterclass",
    category: "AI FILMMAKING",
    progress: 65,
    lessons: "8 lessons",
    image: "https://images.unsplash.com/photo-1485846234645-a62644f84728?w=800"
  },
  {
    title: "Professional AI Video Generation",
    category: "AI VIDEO",
    progress: 35,
    lessons: "12 lessons",
    image: "https://images.unsplash.com/photo-1440404653325-ab127d49abc1?w=800"
  },
  {
    title: "AI Commercial Production",
    category: "ADVERTISING",
    progress: 100,
    lessons: "6 lessons",
    image: "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=800"
  }
];

const lessons = [
  { title: "Introduction to AI Movie Creation", duration: "18:47", done: true },
  { title: "Choosing the Right AI Tools", duration: "22:15", done: true },
  { title: "Creating Consistent Characters", duration: "20:32", done: false },
  { title: "Advanced AI Video Prompts", duration: "19:50", done: false },
  { title: "Editing and Enhancements", duration: "21:17", done: false },
  { title: "Exporting Your Final Video", duration: "16:38", done: false }
];

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState("Overview");
  const [activeLesson, setActiveLesson] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const menu = [
    ["▦", "Overview"],
    ["▶", "My Courses"],
    ["↓", "Downloads"],
    ["▤", "Purchases"],
    ["♡", "Saved Courses"],
    ["◉", "Support"],
    ["⚙", "Settings"]
  ];

  return (
    <div className="dashboard">

      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <a href="/" className="brand dashboard-brand">
          <span className="brand-icon">▶</span>
          <span>AI VIDEO<br />ACADEMY</span>
        </a>

        <div className="sidebar-label">LEARNING SPACE</div>

        <nav className="sidebar-menu">
          {menu.map(([icon, label]) => (
            <button
              key={label}
              className={activeTab === label ? "sidebar-link selected" : "sidebar-link"}
              onClick={() => {
                setActiveTab(label);
                setSidebarOpen(false);
              }}
            >
              <span>{icon}</span>
              {label}
            </button>
          ))}
        </nav>

        <div className="sidebar-premium">
          <span>✦</span>
          <h3>Go Premium</h3>
          <p>Unlock more AI tutorials and learning resources.</p>
          <a href="/#pricing" className="btn btn-primary">Explore Plans →</a>
        </div>

        <a href="/" className="sidebar-home">← Back to website</a>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-topbar">
          <button className="mobile-menu" onClick={() => setSidebarOpen(!sidebarOpen)}>☰</button>
          <div>
            <span className="dashboard-greeting">YOUR LEARNING SPACE</span>
            <h2>Welcome back, Creator 👋</h2>
          </div>
          <div className="profile-area">
            <span className="notification">♧</span>
            <div className="avatar">C</div>
            <span>My Account</span>
          </div>
        </header>

        {activeTab === "Overview" && (
          <>
            <section className="welcome-banner">
              <div>
                <span className="section-label">KEEP CREATING</span>
                <h1>Your Next Big Idea<br />Starts With Learning.</h1>
                <p>Continue your courses and take your AI video skills further.</p>
                <button
                  className="btn btn-primary"
                  onClick={() => setActiveTab("My Courses")}
                >
                  Continue Learning →
                </button>
              </div>
              <div className="welcome-art">✦</div>
            </section>

            <section className="stats-grid">
              <div className="stat-card">
                <span>▤</span>
                <p>Purchased Courses</p>
                <h2>03</h2>
              </div>
              <div className="stat-card">
                <span>▶</span>
                <p>Lessons Completed</p>
                <h2>12</h2>
              </div>
              <div className="stat-card">
                <span>↓</span>
                <p>Available Downloads</p>
                <h2>18</h2>
              </div>
            </section>

            <section className="dashboard-section">
              <div className="section-heading">
                <div>
                  <span className="section-label">YOUR LEARNING</span>
                  <h2>Continue Learning</h2>
                </div>
                <button className="text-button" onClick={() => setActiveTab("My Courses")}>
                  View all →
                </button>
              </div>

              <div className="dashboard-course-grid">
                {myCourses.map((course, index) => (
                  <article className="dashboard-course" key={course.title}>
                    <img src={course.image} alt={course.title} />
                    <div className="dashboard-course-content">
                      <small>{course.category}</small>
                      <h3>{course.title}</h3>
                      <div className="progress-info">
                        <span>{course.progress}% completed</span>
                        <span>{course.lessons}</span>
                      </div>
                      <div className="progress-track">
                        <div style={{ width: `${course.progress}%` }} />
                      </div>
                      <button
                        className="btn btn-primary full-btn"
                        onClick={() => {
                          setActiveTab("My Courses");
                          setActiveLesson(index === 0 ? 0 : 1);
                        }}
                      >
                        {course.progress === 100 ? "Review Course" : "Continue Course"} →
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <section className="dashboard-section">
              <div className="section-heading">
                <div>
                  <span className="section-label">YOUR RESOURCES</span>
                  <h2>Quick Downloads</h2>
                </div>
                <button className="text-button" onClick={() => setActiveTab("Downloads")}>
                  All downloads →
                </button>
              </div>

              <div className="resource-grid">
                <div className="resource-card">
                  <span className="resource-icon">📄</span>
                  <div>
                    <h3>AI Video Prompt Guide</h3>
                    <p>PDF · 4.2 MB</p>
                  </div>
                  <button onClick={() => setActiveTab("Downloads")}>View →</button>
                </div>
                <div className="resource-card">
                  <span className="resource-icon">🎬</span>
                  <div>
                    <h3>Movie Creation Lessons</h3>
                    <p>MP4 · Video resources</p>
                  </div>
                  <button onClick={() => setActiveTab("Downloads")}>View →</button>
                </div>
              </div>
            </section>
          </>
        )}

        {activeTab === "My Courses" && (
          <section className="dashboard-section">
            <span className="section-label">YOUR PURCHASES</span>
            <h1>My Courses</h1>
            <p className="muted">Access your purchased AI video tutorials.</p>

            <div className="dashboard-course-grid">
              {myCourses.map((course) => (
                <article className="dashboard-course" key={course.title}>
                  <img src={course.image} alt={course.title} />
                  <div className="dashboard-course-content">
                    <small>{course.category}</small>
                    <h3>{course.title}</h3>
                    <div className="progress-track">
                      <div style={{ width: `${course.progress}%` }} />
                    </div>
                    <button
                      className="btn btn-primary full-btn"
                      onClick={() => setActiveTab("Course Player")}
                    >
                      Open Course →
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {activeTab === "Course Player" && (
          <section className="dashboard-section">
            <button className="text-button" onClick={() => setActiveTab("My Courses")}>
              ← Back to courses
            </button>
            <h1>AI Movie Creation Masterclass</h1>

            <div className="player-layout">
              <div>
                <div className="video-placeholder">
                  <div className="video-play">▶</div>
                  <span>VIDEO LESSON {activeLesson + 1}</span>
                </div>

                <h2>{lessons[activeLesson].title}</h2>
                <p className="muted">Learn practical techniques and follow along with this lesson.</p>

                <div className="resource-grid">
                  <div className="resource-card">
                    <span>📄</span>
                    <div>
                      <h3>Course PDF Guide</h3>
                      <p>PDF learning material</p>
                    </div>
                    <button onClick={() => setActiveTab("Downloads")}>Downloads →</button>
                  </div>
                </div>
              </div>

              <div className="lesson-list">
                <h3>Course Contents</h3>

                {lessons.map((lesson, index) => (
                  <button
                    key={lesson.title}
                    className={activeLesson === index ? "lesson active-lesson" : "lesson"}
                    onClick={() => setActiveLesson(index)}
                  >
                    <span>{lesson.done ? "✓" : "▶"}</span>
                    <span>{index + 1}. {lesson.title}</span>
                    <small>{lesson.duration}</small>
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        {activeTab === "Downloads" && (
          <section className="dashboard-section">
            <span className="section-label">YOUR FILES</span>
            <h1>My Downloads</h1>
            <p className="muted">
              Access the PDF guides and video resources included with your purchases.
            </p>

            <div className="resource-grid">
              {[
                "AI Video Prompt Guide.pdf",
                "Character Consistency Guide.pdf",
                "AI Movie Creation.mp4",
                "Video Editing Masterclass.mp4"
              ].map((file) => (
                <div className="resource-card" key={file}>
                  <span className="resource-icon">
                    {file.endsWith(".pdf") ? "📄" : "🎬"}
                  </span>
                  <div>
                    <h3>{file}</h3>
                    <p>{file.endsWith(".pdf") ? "PDF Document" : "MP4 Video"}</p>
                  </div>
                  <button onClick={() => alert("Connect your secure download URL to enable this download.")}>
                    ↓ Download
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {!["Overview", "My Courses", "Course Player", "Downloads"].includes(activeTab) && (
          <section className="dashboard-section">
            <span className="section-label">ACCOUNT</span>
            <h1>{activeTab}</h1>
            <p className="muted">
              Your {activeTab.toLowerCase()} information will appear here once connected to your account system.
            </p>
            <button className="btn btn-outline" onClick={() => setActiveTab("Overview")}>
              Back to Dashboard
            </button>
          </section>
        )}

        <footer className="dashboard-footer">
          © 2026 AI Video Academy · Learn. Create. Inspire.
        </footer>
      </main>
    </div>
  );
}
