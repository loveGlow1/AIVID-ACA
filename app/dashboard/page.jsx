"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import "./dashboard.css";

const ICONS = {
  home: "M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z",
  play: "M8 5v14l11-7z",
  download: "M12 3v12m0 0l-4-4m4 4l4-4M4 17v3h16v-3",
  cart: "M3 4h2l2.5 11h10l2-8H6.5M9 20a1 1 0 1 0 0 .01M17 20a1 1 0 1 0 0 .01",
  headset: "M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v5H4zM17 14h3v5h-3zM20 19c0 2-2 3-5 3",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12l2-1-1-3-2 .5-1.5-1.5.5-2-3-1-1 2h-2l-1-2-3 1 .5 2L6.5 8.5 4.5 8l-1 3 2 1v2l-2 1 1 3 2-.5L8 19.5l-.5 2 3 1 1-2h2l1 2 3-1-.5-2 1.5-1.5 2 .5 1-3-2-1z",
  logout: "M9 4H5v16h4M16 8l4 4-4 4M20 12H9",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5",
  bell: "M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4",
  chevron: "M6 9l6 6 6-6",
  back: "M19 12H5m6-6l-6 6 6 6",
  star: "M12 2l3 7 7 .6-5.3 4.7 1.7 7.2L12 17.8 5.6 21.5l1.7-7.2L2 9.6 9 9z",
  users: "M16 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M9.5 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM21 20v-2a4 4 0 0 0-3-3.9M16 3.1a3.5 3.5 0 0 1 0 6.8",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2",
  check: "M5 12l5 5 9-10",
  doc: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6",
  list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  cloud: "M7 18a4 4 0 0 1-.5-8 6 6 0 0 1 11.5 1.5A3.5 3.5 0 0 1 17.5 18M12 11v8m0 0l-3-3m3 3l3-3",
  volume: "M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6",
  fullscreen: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  review: "M4 4h16v12H8l-4 4zM8 9h8M8 12h5",
  related: "M5 12a7 7 0 0 1 14 0M3 12h4m10 0h4M12 5v4m0 6v4"
};

function Icon({ name, size = 20, fill = false }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

const myCourses = [
  { title: "AI Movie Creation: From Idea to Hollywood Scene", category: "AI FILMMAKING", progress: 65, lessons: "8 lessons", image: "https://images.unsplash.com/photo-1485846234645-a62644f84728?w=800" },
  { title: "Professional AI Video Generation", category: "AI VIDEO", progress: 35, lessons: "12 lessons", image: "https://images.unsplash.com/photo-1440404653325-ab127d49abc1?w=800" },
  { title: "AI Commercial Production", category: "ADVERTISING", progress: 100, lessons: "6 lessons", image: "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=800" }
];

const lessons = [
  { title: "Introduction to AI Movie Creation", duration: "18:47", done: true },
  { title: "Using Kling for Cinematic Videos", duration: "22:15", done: false },
  { title: "Character Consistency Techniques", duration: "20:32", done: false },
  { title: "Advanced Prompting Strategies", duration: "19:50", done: false },
  { title: "Editing and Enhancements", duration: "21:17", done: false },
  { title: "Adding Special Effects", duration: "17:24", done: false },
  { title: "Exporting in 4K Quality", duration: "16:38", done: false },
  { title: "Final Project: Your Own AI Movie", duration: "25:21", done: false }
];

const files = [
  { name: "AI Video Prompt Guide.pdf", type: "PDF Document" },
  { name: "Character Consistency Guide.pdf", type: "PDF Document" },
  { name: "AI Movie Creation.mp4", type: "MP4 Video" },
  { name: "Video Editing Masterclass.mp4", type: "MP4 Video" }
];

const menu = [
  ["home", "Dashboard"],
  ["play", "My Courses"],
  ["download", "Downloads"],
  ["cart", "Purchases"],
  ["headset", "Support"],
  ["gear", "Settings"]
];

const downloadNotice = () =>
  alert("Demo only: connect a secure, access-checked download URL to enable this.");

function CoursePlayer({ onBack }) {
  const [activeLesson, setActiveLesson] = useState(0);
  const [tab, setTab] = useState("Overview");
  const lesson = lessons[activeLesson];

  const tabs = [
    ["Overview", "doc"],
    ["Downloads", "download"],
    ["Reviews", "review"],
    ["Related Courses", "related"]
  ];

  return (
    <>
      <div className="dx-course-head">
        <div>
          <button className="dx-back" onClick={onBack}>
            <Icon name="back" size={16} /> Back to Courses
          </button>
          <h1>AI Movie Creation: From Idea to Hollywood Scene</h1>
          <div className="dx-meta">
            <span><span className="dx-star"><Icon name="star" size={16} fill /></span> 4.9 (12.5K reviews)</span>
            <span><Icon name="users" size={16} /> 215K students</span>
            <span><Icon name="clock" size={16} /> 1h 48min</span>
          </div>
        </div>
        <button className="dx-outline-btn" onClick={downloadNotice}>
          <Icon name="cloud" size={20} /> Download All Resources
        </button>
      </div>

      <div className="dx-player-grid">
        <div>
          <div className="dx-video">
            <button className="dx-big-play" aria-label="Play lesson">
              <Icon name="play" size={30} fill />
            </button>
            <span className="dx-video-label">LESSON {activeLesson + 1} · {lesson.title}</span>
            <div className="dx-controls">
              <div className="dx-seek"><div /></div>
              <div className="dx-controls-row">
                <Icon name="play" size={20} fill />
                <Icon name="volume" size={20} />
                <span>0:00 / {lesson.duration}</span>
                <span className="dx-spacer" />
                <b>CC</b>
                <Icon name="gear" size={20} />
                <Icon name="fullscreen" size={20} />
              </div>
            </div>
          </div>
        </div>

        <aside className="dx-contents">
          <div className="dx-contents-head">
            <h3><Icon name="list" size={20} /> Course Contents</h3>
            <span>{lessons.length} Lessons</span>
          </div>
          {lessons.map((l, i) => (
            <button
              key={l.title}
              className={activeLesson === i ? "dx-lesson active" : "dx-lesson"}
              onClick={() => setActiveLesson(i)}
            >
              <span className="dx-lesson-icon">
                <Icon name="play" size={12} fill={activeLesson === i} />
              </span>
              <span className="dx-lesson-title">{i + 1}. {l.title}</span>
              <small>{l.duration}</small>
              {l.done && <span className="dx-done"><Icon name="check" size={12} /></span>}
            </button>
          ))}
        </aside>
      </div>

      <div className="dx-tabs">
        {tabs.map(([label, icon]) => (
          <button key={label} className={tab === label ? "active" : ""} onClick={() => setTab(label)}>
            <Icon name={icon} size={18} /> {label}
          </button>
        ))}
      </div>

      <div className="dx-lower">
        <section className="dx-about">
          {tab === "Overview" && (
            <>
              <h2>About This Tutorial</h2>
              <p>
                Learn how to create stunning AI movies from scratch. In this comprehensive
                tutorial, you&apos;ll discover the best tools, advanced techniques, and
                professional workflows to bring your ideas to life using AI video generation.
              </p>
              <ul className="dx-checks">
                <li><Icon name="check" size={14} /> Step-by-step video lessons</li>
                <li><Icon name="check" size={14} /> Downloadable PDF guide</li>
                <li><Icon name="check" size={14} /> Project files and resources</li>
              </ul>
            </>
          )}
          {tab === "Downloads" && (
            <>
              <h2>Course Downloads</h2>
              <p>Use the download panel to get the video and PDF guide for this course.</p>
            </>
          )}
          {tab === "Reviews" && (
            <>
              <h2>Reviews</h2>
              <p>Student reviews will appear here once they are connected to your database.</p>
            </>
          )}
          {tab === "Related Courses" && (
            <>
              <h2>Related Courses</h2>
              <p>Related courses will appear here once your course catalogue is connected.</p>
            </>
          )}
        </section>

        <section className="dx-downloads">
          <h3><Icon name="download" size={20} /> Your Downloads</h3>
          <button className="dx-solid-btn" onClick={downloadNotice}>
            <Icon name="play" size={16} fill /> Download Video (MP4)
          </button>
          <button className="dx-outline-btn full" onClick={downloadNotice}>
            <Icon name="doc" size={18} /> Download PDF Guide
          </button>
        </section>

        <section className="dx-keep">
          <h3>Keep Learning</h3>
          <p>Explore more premium AI video tutorials today.</p>
          <Link href="/#courses" className="dx-solid-btn">Browse More Courses →</Link>
        </section>
      </div>
    </>
  );
}

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState("Dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [user, setUser] = useState(null);
  const router = useRouter();

  useEffect(() => {
    createClient().auth.getUser().then(({ data }) => setUser(data.user));
  }, []);

  const displayName = user?.user_metadata?.full_name || user?.email?.split("@")[0] || "Creator";

  async function logOut() {
    await createClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  const go = (label) => {
    setActiveTab(label);
    setSidebarOpen(false);
  };

  return (
    <div className="dx">
      <header className="dx-topbar">
        <button className="dx-burger" onClick={() => setSidebarOpen(!sidebarOpen)} aria-label="Menu">☰</button>
        <Link href="/" className="brand">
          <span className="brand-icon">▶</span>
          <span>AI Video<br />Academy</span>
        </Link>

        <nav className="dx-nav">
          <Link href="/" className="pill">Home</Link>
          <Link href="/#courses">Courses <Icon name="chevron" size={14} /></Link>
          <button onClick={() => go("My Courses")}>My Library</button>
          <Link href="/#pricing">Pricing</Link>
          <Link href="/#about">About</Link>
          <Link href="/#footer">Support</Link>
        </nav>

        <div className="dx-search">
          <input placeholder="Search tutorials..." aria-label="Search tutorials" />
          <Icon name="search" size={18} />
        </div>

        <button className="dx-bell" aria-label="Notifications">
          <Icon name="bell" size={22} />
          <i>2</i>
        </button>

        <div className="dx-user">
          <span className="avatar">{displayName[0]?.toUpperCase()}</span>
          <span>{displayName}</span>
          <Icon name="chevron" size={14} />
        </div>
      </header>

      <div className="dx-body">
        <aside className={sidebarOpen ? "dx-sidebar open" : "dx-sidebar"}>
          <nav>
            {menu.map(([icon, label]) => (
              <button
                key={label}
                className={activeTab === label ? "dx-side-link active" : "dx-side-link"}
                onClick={() => go(label)}
              >
                <Icon name={icon} size={22} /> {label}
              </button>
            ))}
            <button className="dx-side-link" onClick={logOut}><Icon name="logout" size={22} /> Log Out</button>
          </nav>

          <div className="dx-premium">
            <span className="dx-crown">♛</span>
            <h3>Go Premium</h3>
            <p>Get unlimited access to all AI video tutorials.</p>
            <Link href="/#pricing" className="dx-solid-btn">Upgrade Now →</Link>
          </div>
        </aside>

        <main className="dx-main">
          {activeTab === "Dashboard" && <CoursePlayer onBack={() => go("My Courses")} />}

          {activeTab === "My Courses" && (
            <section>
              <span className="section-label">YOUR PURCHASES</span>
              <h1 className="dx-h1">My Courses</h1>
              <p className="muted">Access your purchased AI video tutorials.</p>
              <div className="dx-course-grid">
                {myCourses.map((c) => (
                  <article className="dx-course" key={c.title}>
                    <img src={c.image} alt={c.title} />
                    <div className="dx-course-body">
                      <small>{c.category}</small>
                      <h3>{c.title}</h3>
                      <div className="dx-progress-info">
                        <span>{c.progress}% completed</span>
                        <span>{c.lessons}</span>
                      </div>
                      <div className="dx-progress"><div style={{ width: `${c.progress}%` }} /></div>
                      <button className="dx-solid-btn" onClick={() => go("Dashboard")}>
                        {c.progress === 100 ? "Review Course" : "Continue Course"} →
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {activeTab === "Downloads" && (
            <section>
              <span className="section-label">YOUR FILES</span>
              <h1 className="dx-h1">My Downloads</h1>
              <p className="muted">PDF guides and video resources included with your purchases.</p>
              <div className="dx-file-list">
                {files.map((f) => (
                  <div className="dx-file" key={f.name}>
                    <span className="dx-file-icon"><Icon name={f.name.endsWith(".pdf") ? "doc" : "play"} size={22} /></span>
                    <div>
                      <h3>{f.name}</h3>
                      <p>{f.type}</p>
                    </div>
                    <button className="dx-outline-btn" onClick={downloadNotice}>
                      <Icon name="download" size={16} /> Download
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {["Purchases", "Support", "Settings"].includes(activeTab) && (
            <section>
              <span className="section-label">ACCOUNT</span>
              <h1 className="dx-h1">{activeTab}</h1>
              <p className="muted">
                Your {activeTab.toLowerCase()} information will appear here once connected to your account system.
              </p>
              <button className="dx-outline-btn" onClick={() => go("Dashboard")}>Back to Dashboard</button>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
