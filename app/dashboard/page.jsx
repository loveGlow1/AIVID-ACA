"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Icon from "@/components/Icon";
import CoursePlayer from "@/components/CoursePlayer";
import { naira, fmtDate, daysLeft, isLifetime, thumbUrl, safeName, downloadPrivate, FALLBACK_THUMBS } from "@/lib/academy";
import "./dashboard.css";

// Tabs live in the URL hash so the browser's Back and Forward buttons move between them.
const SLUGS = {
  "Dashboard": "dashboard", "Featured Courses": "featured", "My Courses": "my-courses",
  "Downloads": "downloads", "Purchases": "purchases", "Support": "support", "Settings": "settings"
};
const tabFromHash = () => {
  if (typeof window === "undefined") return "Dashboard";
  const slug = window.location.hash.replace("#", "");
  return Object.keys(SLUGS).find((k) => SLUGS[k] === slug) || "Dashboard";
};

const MENU = [
  ["home", "Dashboard"],
  ["star", "Featured Courses"],
  ["play", "My Courses"],
  ["download", "Downloads"],
  ["cart", "Purchases"],
  ["headset", "Support"],
  ["gear", "Settings"]
];

export default function Dashboard() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [courses, setCourses] = useState([]);
  const [lessons, setLessons] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [progress, setProgress] = useState({});
  const [activeTab, setActiveTab] = useState("Dashboard");
  const [selectedId, setSelectedId] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [dlMsg, setDlMsg] = useState("");

  const load = useCallback(async () => {
    const { data: { user: u } } = await supabase.auth.getUser();
    if (!u) return router.replace("/login");
    setUser(u);
    const [c, l, p, pr, a] = await Promise.all([
      supabase.from("academy_courses").select("*").eq("published", true).order("created_at"),
      supabase.from("academy_lessons").select("*").order("position"),
      supabase.from("academy_purchases").select("*").order("purchased_at", { ascending: false }),
      supabase.from("academy_progress").select("*"),
      supabase.from("academy_admins").select("user_id").maybeSingle()
    ]);
    const err = c.error || l.error || p.error || pr.error;
    if (err) setLoadError(err.message);
    setCourses(c.data || []);
    setLessons(l.data || []);
    setPurchases(p.data || []);
    setProgress(Object.fromEntries((pr.data || []).map((r) => [r.lesson_id, r])));
    setIsAdmin(!!a.data);
    setLoading(false);
  }, [supabase, router]);

  useEffect(() => { load(); }, [load]);

  const displayName = user?.user_metadata?.full_name || user?.email?.split("@")[0] || "Creator";

  const lessonsByCourse = useMemo(() => {
    const m = {};
    lessons.forEach((l) => (m[l.course_id] ||= []).push(l));
    return m;
  }, [lessons]);

  // latest expiry per course; "active" is judged by the clock
  const accessByCourse = useMemo(() => {
    const m = {};
    purchases.forEach((p) => {
      if (!m[p.course_id] || new Date(p.expires_at) > new Date(m[p.course_id].expiresAt)) {
        m[p.course_id] = { expiresAt: p.expires_at };
      }
    });
    Object.values(m).forEach((a) => (a.active = new Date(a.expiresAt) > new Date()));
    return m;
  }, [purchases]);

  const purchasedCourses = courses.filter((c) => accessByCourse[c.id]);
  const selected =
    purchasedCourses.find((c) => c.id === selectedId) ||
    purchasedCourses.find((c) => accessByCourse[c.id].active) ||
    purchasedCourses[0];

  const go = (label) => {
    if (label !== activeTab) window.history.pushState(null, "", `#${SLUGS[label] || "dashboard"}`);
    setActiveTab(label);
    setSidebarOpen(false);
    window.scrollTo(0, 0);
  };

  // follow the hash on first load and on Back / Forward
  useEffect(() => {
    setActiveTab(tabFromHash());
    const onPop = () => { setActiveTab(tabFromHash()); setSidebarOpen(false); };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const openCourse = (id) => {
    if (id === null) return go("My Courses");
    setSelectedId(id);
    go("Dashboard");
  };
  const onProgress = (lessonId, patch) =>
    setProgress((prev) => ({ ...prev, [lessonId]: { ...prev[lessonId], lesson_id: lessonId, ...patch } }));

  async function logOut() {
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  const percent = (course) => {
    const ls = lessonsByCourse[course.id] || [];
    if (!ls.length) return 0;
    return Math.round((ls.filter((l) => progress[l.id]?.completed).length / ls.length) * 100);
  };

  const download = async (bucket, path, name) => {
    setDlMsg("");
    try { await downloadPrivate(supabase, bucket, path, name); }
    catch (e) { setDlMsg(e.message || "Download failed"); }
  };

  const Empty = (
    <section className="dx-empty">
      <Icon name="play" size={34} />
      <h2>No courses yet</h2>
      <p className="muted">
        {courses.length === 0
          ? "Courses haven't been published yet. Check back soon."
          : "Once you buy a course it appears here and stays available for 31 days."}
      </p>
      <button className="dx-solid-btn" onClick={() => go("Featured Courses")}>Browse Featured Courses →</button>
      {isAdmin && <Link href="/admin" className="dx-outline-btn">Open admin to upload courses</Link>}
    </section>
  );

  return (
    <div className="dx">
      <header className="dx-topbar">
        <button className="dx-burger" onClick={() => setSidebarOpen(!sidebarOpen)} aria-label="Menu">☰</button>
        <Link href="/dashboard" className="brand">
          <span className="brand-icon">▶</span>
          <span>AI Video<br />Academy</span>
        </Link>

        <nav className="dx-nav">
          <button className={activeTab === "Dashboard" ? "pill" : ""} onClick={() => go("Dashboard")}>Home</button>
          <button onClick={() => go("Featured Courses")}>Courses <Icon name="chevron" size={14} /></button>
          <button onClick={() => go("My Courses")}>My Library</button>
          <Link href="/plans">Pricing</Link>
          <button onClick={() => go("Support")}>Support</button>
        </nav>

        <div className="dx-search">
          <input placeholder="Search tutorials..." aria-label="Search tutorials" />
          <Icon name="search" size={18} />
        </div>

        <button className="dx-bell" aria-label="Notifications"><Icon name="bell" size={22} /></button>

        <div className="dx-user">
          <span className="avatar">{displayName[0]?.toUpperCase()}</span>
          <span>{displayName}</span>
          <Icon name="chevron" size={14} />
        </div>
      </header>

      <div className="dx-body">
        <aside className={sidebarOpen ? "dx-sidebar open" : "dx-sidebar"}>
          <nav>
            {MENU.map(([icon, label]) => (
              <button key={label} className={activeTab === label ? "dx-side-link active" : "dx-side-link"} onClick={() => go(label)}>
                <Icon name={icon} size={22} /> {label}
              </button>
            ))}
            {isAdmin && (
              <Link href="/admin" className="dx-side-link"><Icon name="shield" size={22} /> Admin</Link>
            )}
            <button className="dx-side-link" onClick={logOut}><Icon name="logout" size={22} /> Log Out</button>
          </nav>

          <div className="dx-premium">
            <span className="dx-crown">♛</span>
            <h3>Go Premium</h3>
            <p>Get unlimited access to all AI video tutorials.</p>
            <Link href="/plans" className="dx-solid-btn">Upgrade Now →</Link>
          </div>
        </aside>

        <main className="dx-main">
          {loading && <p className="muted">Loading your library…</p>}
          {loadError && <p className="dx-err">Couldn&apos;t load your courses: {loadError}</p>}

          {!loading && activeTab === "Dashboard" && (
            selected ? (
              <CoursePlayer
                key={selected.id}
                supabase={supabase}
                user={user}
                displayName={displayName}
                course={selected}
                lessons={lessonsByCourse[selected.id] || []}
                access={accessByCourse[selected.id]}
                progress={progress}
                onProgress={onProgress}
                allCourses={courses}
                purchasedCourses={purchasedCourses}
                onSelectCourse={openCourse}
                onBrowse={() => go("Featured Courses")}
              />
            ) : Empty
          )}

          {!loading && activeTab === "Featured Courses" && (
            <section>
              <span className="section-label">EXPLORE</span>
              <h1 className="dx-h1">Featured Courses</h1>
              <p className="muted">Everything on the academy, with your own access shown on each course.</p>
              {courses.length === 0 && <p className="muted">New courses are on the way.</p>}
              <div className="dx-course-grid">
                {courses.map((c) => {
                  const a = accessByCourse[c.id];
                  const img = thumbUrl(supabase, c.thumbnail_path) || FALLBACK_THUMBS[c.slug];
                  const status = !a ? "NOT ENROLLED" : a.active ? (isLifetime(a.expiresAt) ? "YOURS · LIFETIME ACCESS" : `YOURS · ${daysLeft(a.expiresAt)} DAYS LEFT`) : "ACCESS ENDED";
                  return (
                    <article className="dx-course" key={c.id}>
                      {img ? <img src={img} alt={c.title} /> : <div className="dx-course-ph"><Icon name="play" size={30} /></div>}
                      <div className="dx-course-body">
                        <small className={a?.active ? "" : "dim"}>{status}</small>
                        <h3>{c.title}</h3>
                        <p className="dx-clamp">{c.description}</p>
                        {a?.active ? (
                          <button className="dx-solid-btn" onClick={() => openCourse(c.id)}>
                            {percent(c) === 100 ? "Review Course" : "Continue Course"} →
                          </button>
                        ) : a ? (
                          <Link className="dx-solid-btn" href={`/checkout?kind=course&id=${c.id}`}>Buy again — {naira(c.price_ngn)}</Link>
                        ) : (
                          <Link className="dx-outline-btn" href={`/courses/${c.slug}`}>View course →</Link>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {!loading && activeTab === "My Courses" && (
            <section>
              <span className="section-label">YOUR PURCHASES</span>
              <h1 className="dx-h1">My Courses</h1>
              <p className="muted">Your plan sets how long each course stays available.</p>
              {purchasedCourses.length === 0 && Empty}
              <div className="dx-course-grid">
                {purchasedCourses.map((c) => {
                  const a = accessByCourse[c.id];
                  const img = thumbUrl(supabase, c.thumbnail_path) || FALLBACK_THUMBS[c.slug];
                  return (
                    <article className="dx-course" key={c.id}>
                      {img ? <img src={img} alt={c.title} /> : <div className="dx-course-ph"><Icon name="play" size={30} /></div>}
                      <div className="dx-course-body">
                        <small>{a.active ? (isLifetime(a.expiresAt) ? "LIFETIME ACCESS" : `${daysLeft(a.expiresAt)} DAYS LEFT`) : "ACCESS ENDED"}</small>
                        <h3>{c.title}</h3>
                        <div className="dx-progress-info">
                          <span>{percent(c)}% completed</span>
                          <span>{(lessonsByCourse[c.id] || []).length} lessons</span>
                        </div>
                        <div className="dx-progress"><div style={{ width: `${percent(c)}%` }} /></div>
                        {a.active ? (
                          <button className="dx-solid-btn" onClick={() => openCourse(c.id)}>
                            {percent(c) === 100 ? "Review Course" : "Continue Course"} →
                          </button>
                        ) : (
                          <Link className="dx-solid-btn" href={`/checkout?kind=course&id=${c.id}`}>Buy again — {naira(c.price_ngn)}</Link>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {!loading && activeTab === "Downloads" && (
            <section>
              <span className="section-label">YOUR FILES</span>
              <h1 className="dx-h1">My Downloads</h1>
              <p className="muted">PDF guides from courses you currently have access to.</p>
              {dlMsg && <p className="dx-err">{dlMsg}</p>}
              <div className="dx-file-list">
                {purchasedCourses.filter((c) => accessByCourse[c.id].active).flatMap((c) =>
                  (lessonsByCourse[c.id] || []).filter((l) => l.pdf_path || (c.allow_download && l.video_path)).flatMap((l) => {
                    const rows = [];
                    if (l.pdf_path) rows.push({ key: l.id + "p", name: `${l.title}.pdf`, type: "PDF Document", icon: "doc", bucket: "academy-files", path: l.pdf_path, course: c.title });
                    if (c.allow_download && l.video_path) rows.push({ key: l.id + "v", name: `${l.title}.mp4`, type: "MP4 Video", icon: "play", bucket: "academy-videos", path: l.video_path, course: c.title });
                    return rows;
                  })
                ).map((f) => (
                  <div className="dx-file" key={f.key}>
                    <span className="dx-file-icon"><Icon name={f.icon} size={22} /></span>
                    <div><h3>{f.name}</h3><p>{f.type} · {f.course}</p></div>
                    <button className="dx-outline-btn" onClick={() => download(f.bucket, f.path, safeName(f.name))}>
                      <Icon name="download" size={16} /> Download
                    </button>
                  </div>
                ))}
              </div>
              {purchasedCourses.every((c) => !accessByCourse[c.id].active) && (
                <p className="muted">No active courses. Downloads appear while your 31-day access is active.</p>
              )}
            </section>
          )}

          {!loading && activeTab === "Purchases" && (
            <section>
              <span className="section-label">BILLING</span>
              <h1 className="dx-h1">Purchases</h1>
              {purchases.length === 0 && <p className="muted">You haven&apos;t bought anything yet.</p>}
              <div className="dx-file-list">
                {purchases.map((p) => {
                  const c = courses.find((x) => x.id === p.course_id);
                  const live = new Date(p.expires_at) > new Date();
                  return (
                    <div className="dx-file" key={p.id}>
                      <div>
                        <h3>{c?.title || "Course"}</h3>
                        <p>Bought {fmtDate(p.purchased_at)} · {live ? (isLifetime(p.expires_at) ? "lifetime access" : `expires ${fmtDate(p.expires_at)}`) : `expired ${fmtDate(p.expires_at)}`}</p>
                      </div>
                      <span className={live ? "dx-pill ok" : "dx-pill off"}>{live ? "Active" : "Expired"}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {!loading && activeTab === "Support" && (
            <section>
              <span className="section-label">HELP</span>
              <h1 className="dx-h1">Support</h1>
              <p className="muted">Need help with a course or a payment? Support contact details will be added here.</p>
            </section>
          )}

          {!loading && activeTab === "Settings" && (
            <section>
              <span className="section-label">ACCOUNT</span>
              <h1 className="dx-h1">Settings</h1>
              <div className="dx-file-list">
                <div className="dx-file"><div><h3>Name</h3><p>{displayName}</p></div></div>
                <div className="dx-file"><div><h3>Email</h3><p>{user?.email}</p></div></div>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
