"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Icon from "@/components/Icon";
import CoursePlayer from "@/components/CoursePlayer";
import MotionThumb from "@/components/MotionThumb";
import { useLive } from "@/lib/live";
import QuickBuy from "@/components/QuickBuy";
import { listOffline, removeOffline, rememberUser, rememberedUser, forgetUser } from "@/lib/offline";
import SupportCenter from "@/components/SupportCenter";
import OfflineCheck from "@/components/OfflineCheck";
import { naira, fmtDate, daysLeft, isLifetime, accessText, thumbUrl, safeName, downloadPrivate, FALLBACK_THUMBS, titleCase, fmtTotal, LIFETIME_DAYS, squareAvatar } from "@/lib/academy";
import "./dashboard.css";
import Brand from "@/components/Logo";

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
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [courses, setCourses] = useState([]);
  const [lessons, setLessons] = useState([]);
  const [modules, setModules] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [progress, setProgress] = useState({});
  const [activeTab, setActiveTab] = useState("Dashboard");
  const [selectedId, setSelectedId] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [dlMsg, setDlMsg] = useState("");
  const [orders, setOrders] = useState([]);
  const [packageNames, setPackageNames] = useState({});
  const [packages, setPackages] = useState([]);
  const [viewDays, setViewDays] = useState([]);
  const [courseFiles, setCourseFiles] = useState([]);
  const [readyIds, setReadyIds] = useState(new Set());
  const [packageLinks, setPackageLinks] = useState([]);
  const [profileOpen, setProfileOpen] = useState(false);
  const [myDownloads, setMyDownloads] = useState([]);
  const [myMessages, setMyMessages] = useState([]);
  const [dlFilter, setDlFilter] = useState("all"); // all | video | pdf
  const [dlSort, setDlSort] = useState("newest"); // newest | oldest | name
  const [dlMenu, setDlMenu] = useState(null);
  const [offlineList, setOfflineList] = useState([]);
  const [quick, setQuick] = useState(null); // course whose quick-look is open
  const [now, setNow] = useState(() => Date.now());
  const [query, setQuery] = useState("");
  const [bellOpen, setBellOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [pw, setPw] = useState("");
  const [oldPw, setOldPw] = useState("");
  const [settingsMsg, setSettingsMsg] = useState("");
  const [fp1, setFp1] = useState("");
  const [fp2, setFp2] = useState("");
  const [fpMsg, setFpMsg] = useState("");
  const [fpBusy, setFpBusy] = useState(false);

  const load = useCallback(async () => {
    // no connection, or one that only pretends to work: after a few seconds we carry on with what is saved on this device
    const within = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r("timeout"), ms))]);
    let u = null, slow = false;
    try { const r = await within(supabase.auth.getUser(), 7000); if (r === "timeout") slow = true; else u = r?.data?.user || null; } catch {}
    const offline = (typeof navigator !== "undefined" && !navigator.onLine) || slow;
    if (!u && offline) {
      // signed in on this device, no connection: the sign-in may have run out and cannot be renewed now, so the remembered student is used
      let sess = null; try { const r = await within(supabase.auth.getSession(), 3000); sess = r === "timeout" ? null : r?.data?.session?.user || null; } catch {}
      u = sess || rememberedUser();
    }
    if (!u) return router.replace("/login");
    if (!offline) rememberUser(u);
    setUser(u);
    if (offline) {
      // no connection: show what was saved the last time the dashboard loaded, so saved lessons still play
      try {
        const snap = JSON.parse(localStorage.getItem("aa_snapshot") || "null");
        if (snap && snap.userId === u.id) {
          setCourses(snap.courses); setLessons(snap.lessons); setModules(snap.modules || []); setPurchases(snap.purchases); setProgress(snap.progress);
          setOrders(snap.orders); setPackages(snap.packages); setPackageNames(Object.fromEntries(snap.packages.map((x) => [x.id, x.title])));
          setViewDays(snap.viewDays); setCourseFiles(snap.courseFiles); setReadyIds(new Set(snap.ready)); setPackageLinks(snap.packageLinks);
        }
      } catch {}
      return setLoading(false);
    }
    const [c, l, p, pr, o, pk, pkc, vd, cf, rd, dl, sm, md] = await Promise.all([
      supabase.from("academy_courses").select("*").eq("published", true).order("price_ngn").order("created_at"),
      supabase.from("academy_lessons").select("*").order("position"),
      supabase.from("academy_purchases").select("*").eq("user_id", u.id).order("purchased_at", { ascending: false }),
      supabase.from("academy_progress").select("*").eq("user_id", u.id),
      supabase.from("academy_orders").select("id,reference,kind,package_id,course_id,amount_ngn,status,paid_at").eq("user_id", u.id).order("created_at", { ascending: false }),
      supabase.from("academy_packages").select("id,title,price_ngn,access_days,viewing_days,video_days,scope").eq("published", true).order("price_ngn"),
      supabase.from("academy_package_courses").select("package_id,course_id"),
      supabase.from("academy_view_days").select("*").eq("user_id", u.id),
      supabase.from("academy_course_files").select("*").order("position"),
      supabase.rpc("academy_ready_packages"),
      supabase.from("academy_downloads").select("item_kind,item_id,created_at").eq("user_id", u.id),
      supabase.from("academy_support_messages").select("*").eq("user_id", u.id).order("created_at", { ascending: false }).limit(20),
      supabase.from("academy_modules").select("*").order("position")
    ]);
    const err = c.error || l.error || p.error || pr.error;
    if (err) setLoadError(err.message);
    setCourses(c.data || []);
    setLessons(l.data || []);
    setModules(md.error ? [] : md.data || []); // until the modules migration is applied this is simply empty
    setPurchases(p.data || []);
    setProgress(Object.fromEntries((pr.data || []).map((r) => [r.lesson_id, r])));
    setOrders(o.data || []);
    setPackageNames(Object.fromEntries((pk.data || []).map((x) => [x.id, x.title])));
    setPackages(pk.data || []);
    setViewDays(vd.data || []);
    setCourseFiles(cf.data || []);
    setReadyIds(new Set(rd.data || []));
    setPackageLinks(pkc.data || []);
    setMyDownloads(dl.data || []);
    setMyMessages(sm.data || []);
    if (!err) {
      try {
        localStorage.setItem("aa_snapshot", JSON.stringify({
          userId: u.id, courses: c.data || [], lessons: l.data || [], purchases: p.data || [],
          progress: Object.fromEntries((pr.data || []).map((r) => [r.lesson_id, r])), orders: o.data || [], packages: pk.data || [],
          viewDays: vd.data || [], courseFiles: cf.data || [], ready: rd.data || [], packageLinks: pkc.data || [], modules: md.error ? [] : md.data || []
        }));
      } catch {}
    }
    setLoading(false);
  }, [supabase, router]);

  useEffect(() => { load(); }, [load]);

  // keep the dashboard shell on this device so saved lessons can be opened with no connection
  useEffect(() => {
    if (!("serviceWorker" in navigator) || !navigator.onLine) return;
    navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready).then(async (reg) => {
      const c = await caches.open("aivid-shell-v2");
      const res = await fetch("/dashboard", { credentials: "include" });
      if (res.ok && !res.redirected) await c.put("/dashboard", res);
      // also store every script, style and font this page is using, so the first visit is complete too
      const urls = [...new Set(performance.getEntriesByType("resource").map((r) => r.name))].filter((u) => u.startsWith(location.origin));
      (reg.active || navigator.serviceWorker.controller)?.postMessage({ type: "cache", urls });
    }).catch(() => {});
  }, []);

  // the moment the connection comes back, refresh everything from the server
  useEffect(() => {
    const back = () => load();
    window.addEventListener("online", back);
    return () => window.removeEventListener("online", back);
  }, [load]);

  // stay live: purchases, courses, lessons, progress, orders and plans refresh on their own
  useLive(supabase, ["academy_purchases", "academy_courses", "academy_lessons", "academy_progress", "academy_orders", "academy_packages", "academy_view_days", "academy_course_files", "academy_lesson_packages", "academy_support_messages"], load);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000); // re-check expiry every 30 s
    return () => clearInterval(id);
  }, []);

  const displayName = titleCase(user?.user_metadata?.full_name || user?.email?.split("@")[0] || "Creator");

  const lessonsByCourse = useMemo(() => {
    const m = {};
    lessons.forEach((l) => (m[l.course_id] ||= []).push(l));
    return m;
  }, [lessons]);

  // Access per course. A pass works while its window is open and, for viewing-day passes, while a viewing day is left
  // (or today is already counted). Whichever of the student's passes is usable wins.
  const lagosToday = new Date(now).toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
  const packageScope = useMemo(() => Object.fromEntries(packages.map((p) => [p.id, p.scope])), [packages]);
  const accessByCourse = useMemo(() => {
    const m = {};
    const countedToday = new Set(viewDays.filter((v) => v.day === lagosToday).map((v) => v.course_id));
    purchases.forEach((p) => {
      const windowOpen = new Date(p.expires_at).getTime() > now;
      const allowed = p.viewing_days_allowed;
      const used = viewDays.filter((v) => v.purchase_id === p.id).length;
      const today = countedToday.has(p.course_id);
      const filesOpen = windowOpen && (allowed == null || today || used < allowed); // PDF and downloads follow the whole window
      const videoEnd = p.video_expires_at ? new Date(p.video_expires_at).getTime() : null; // some plans open the video for a shorter time
      const usable = filesOpen && (videoEnd == null || videoEnd > now);
      const forever = isLifetime(p.expires_at);
      const lifetime = forever && packageScope[p.package_id] === "all"; // only the bundle is lifetime
      const cand = { expiresAt: p.expires_at, videoExpiresAt: p.video_expires_at, windowOpen, usable, filesOpen, lifetime, gift: forever && !lifetime, viewing: allowed == null ? null : { allowed, used, today } };
      const cur = m[p.course_id];
      const better = !cur || (cand.usable && !cur.usable) || (cand.usable === cur.usable && cand.filesOpen && !cur.filesOpen) || (cand.usable === cur.usable && cand.filesOpen === cur.filesOpen && new Date(cand.expiresAt) > new Date(cur.expiresAt));
      if (better) m[p.course_id] = cand;
    });
    Object.values(m).forEach((a) => { a.active = a.usable; a.filesActive = a.filesOpen; a.reason = a.usable ? null : a.filesOpen ? "video_ended" : a.windowOpen ? "used" : "ended"; });
    return m;
  }, [purchases, viewDays, now, lagosToday, packageScope]);

  // the one-line state of a course on its card
  const courseStatus = (a) => {
    if (!a) return "NOT UNLOCKED";
    if (a.lifetime) return "YOURS · LIFETIME ACCESS";
    if (a.gift) return "YOURS · FULL ACCESS (GIFT)";
    if (a.active) {
      if (a.videoExpiresAt) return `YOURS · VIDEO ${daysLeft(a.videoExpiresAt)} DAY${daysLeft(a.videoExpiresAt) === 1 ? "" : "S"} LEFT`;
      if (a.viewing) return `YOURS · ${a.viewing.allowed - a.viewing.used} VIEWING DAY${a.viewing.allowed - a.viewing.used === 1 ? "" : "S"} LEFT`;
      return `YOURS · ${daysLeft(a.expiresAt)} DAYS LEFT`;
    }
    return a.reason === "video_ended" ? "VIDEO ENDED · PDF AND DOWNLOADS OPEN" : a.reason === "used" ? "VIEWING DAYS USED" : "ACCESS ENDED";
  };
  const purchasedCourses = courses.filter((c) => accessByCourse[c.id]);
  const selected =
    purchasedCourses.find((c) => c.id === selectedId) ||
    purchasedCourses.find((c) => accessByCourse[c.id].active) ||
    purchasedCourses[0];

  // close the search results, bell and profile menu when clicking elsewhere
  useEffect(() => {
    const onDown = (e) => {
      const w = e.target.closest?.("[data-pop]")?.dataset.pop;
      if (w !== "bell") setBellOpen(false);
      if (w !== "profile") setProfileOpen(false);
      if (w !== "search") setQuery("");
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  // cheapest plan that unlocks each course (what the storefront sells)
  // storefront order: Beginner -> Intermediate -> Advanced, the all-in-one bundle (no level) last
  const featured = useMemo(() => {
    const rank = { Beginner: 0, Intermediate: 1, Advanced: 2 };
    return [...courses].sort((x, y) => (rank[x.level] ?? 9) - (rank[y.level] ?? 9) || (x.price_ngn || 0) - (y.price_ngn || 0));
  }, [courses]);

  const offers = useMemo(() => {
    const m = {};
    courses.forEach((c) => {
      const options = packages.filter((p) => p.scope === "all" || packageLinks.some((l) => l.package_id === p.id && l.course_id === c.id));
      options.sort((a, b) => a.price_ngn - b.price_ngn);
      if (options[0]) m[c.id] = options[0];
    });
    return m;
  }, [courses, packages, packageLinks]);

  // search across live courses and lessons
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const out = [];
    courses.forEach((c) => {
      const hit = `${c.title} ${c.description || ""}`.toLowerCase().includes(q);
      if (hit) {
        const a = accessByCourse[c.id];
        out.push({ key: `c-${c.id}`, title: c.title, sub: a?.active ? "Your course" : a ? "Access ended" : "Course", open: () => (a ? openCourse(c.id) : router.push(`/courses/${c.slug}`)) });
      }
    });
    lessons.forEach((l) => {
      if (!l.title.toLowerCase().includes(q)) return;
      const c = courses.find((x) => x.id === l.course_id);
      if (!c) return;
      const a = accessByCourse[c.id];
      out.push({ key: `l-${l.id}`, title: l.title, sub: `Lesson · ${c.title}`, open: () => (a ? openCourse(c.id) : router.push(`/courses/${c.slug}`)) });
    });
    return out.slice(0, 8);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, courses, lessons, accessByCourse]);

  // notifications come straight from the student's purchases: expiring soon / just ended
  const alerts = useMemo(() => {
    const out = [];
    courses.forEach((c) => {
      const a = accessByCourse[c.id];
      if (!a) return;
      const left = Math.ceil((new Date(a.expiresAt).getTime() - Math.max(now, Date.now())) / 86400000);
      if (a.reason === "video_ended") {
        const renew = !!c.renewal_price_ngn;
        out.push({ key: `video-${c.id}`, title: `${c.title}: video access has ended`, sub: `PDF and downloads stay open until ${fmtDate(a.expiresAt)}`, cta: renew ? `Renew video · ${naira(c.renewal_price_ngn)}` : "Renew", href: renew ? `/checkout?kind=renewal&id=${c.id}` : `/checkout?kind=course&id=${c.id}` });
      } else if (a.active && !a.lifetime && !a.gift && left <= 5) {
        out.push({ key: `soon-${c.id}`, title: `${c.title} ends in ${left} day${left === 1 ? "" : "s"}`, sub: `Access until ${fmtDate(a.expiresAt)}`, cta: "Renew", href: `/checkout?kind=course&id=${c.id}` });
      } else if (!a.active && -left <= 14) {
        out.push({ key: `ended-${c.id}`, title: `${c.title} access has ended`, sub: `Ended ${fmtDate(a.expiresAt)}`, cta: "Renew", href: `/checkout?kind=course&id=${c.id}` });
      }
    });
    return out;
  }, [courses, accessByCourse, now]);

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
    setProgress((prev) => ({ ...prev, [lessonId]: { ...prev[lessonId], lesson_id: lessonId, updated_at: new Date().toISOString(), ...patch } }));

  const avatarUrl = user?.user_metadata?.avatar_url || null;
  const [avatarBusy, setAvatarBusy] = useState(false);
  async function uploadAvatar(file) {
    if (!file) return;
    setSettingsMsg("");
    if (!file.type.startsWith("image/")) return setSettingsMsg("Choose a picture (JPG, PNG or WebP).");
    if (file.size > 12 * 1048576) return setSettingsMsg("That picture is too large. Choose one under 12 MB.");
    setAvatarBusy(true);
    try {
      const blob = await squareAvatar(file);
      const path = `${user.id}/avatar-${Date.now()}.jpg`;
      const { error: upErr } = await supabase.storage.from("academy-avatars").upload(path, blob, { contentType: "image/jpeg", cacheControl: "3600" });
      if (upErr) throw upErr;
      const url = supabase.storage.from("academy-avatars").getPublicUrl(path).data.publicUrl;
      const { data, error } = await supabase.auth.updateUser({ data: { avatar_url: url, avatar_path: path } });
      if (error) throw error;
      const old = user?.user_metadata?.avatar_path;
      if (old && old !== path) supabase.storage.from("academy-avatars").remove([old]).then(() => {});
      setUser(data.user);
      setSettingsMsg("Profile photo updated.");
    } catch (e) { setSettingsMsg(e.message || "Could not upload the picture."); }
    setAvatarBusy(false);
  }
  async function removeAvatar() {
    setSettingsMsg("");
    setAvatarBusy(true);
    const old = user?.user_metadata?.avatar_path;
    if (old) await supabase.storage.from("academy-avatars").remove([old]);
    const { data, error } = await supabase.auth.updateUser({ data: { avatar_url: null, avatar_path: null } });
    setAvatarBusy(false);
    if (error) return setSettingsMsg(error.message);
    setUser(data.user);
    setSettingsMsg("Profile photo removed.");
  }

  async function saveName(e) {
    e.preventDefault();
    setSettingsMsg("");
    const name = (nameDraft || displayName).trim();
    if (name.length < 2) return setSettingsMsg("Enter your name.");
    const { data, error } = await supabase.auth.updateUser({ data: { full_name: name } });
    if (error) return setSettingsMsg(error.message);
    setUser(data.user);
    setSettingsMsg("Name saved.");
  }

  async function setFirstPassword(e) {
    e.preventDefault();
    setFpMsg("");
    if (fp1.length < 8) return setFpMsg("Use at least 8 characters.");
    if (fp1 !== fp2) return setFpMsg("The two passwords don't match.");
    setFpBusy(true);
    const { data, error } = await supabase.auth.updateUser({ password: fp1, data: { temp_password: false } });
    setFpBusy(false);
    if (error) return setFpMsg(error.message);
    setFp1(""); setFp2("");
    if (data?.user) setUser(data.user);
  }

  async function savePassword(e) {
    e.preventDefault();
    setSettingsMsg("");
    if (!oldPw) return setSettingsMsg("Enter your current password first.");
    if (pw.length < 8) return setSettingsMsg("Use at least 8 characters for the new password.");
    if (pw === oldPw) return setSettingsMsg("Choose a new password that is different from your current one.");
    // prove it is really them: the current password must be correct before anything changes
    const { error: wrong } = await supabase.auth.signInWithPassword({ email: user.email, password: oldPw });
    if (wrong) return setSettingsMsg("Your current password is incorrect.");
    const { error } = await supabase.auth.updateUser({ password: pw, current_password: oldPw });
    if (error) return setSettingsMsg(error.message);
    setPw("");
    setOldPw("");
    if (user?.user_metadata?.temp_password) { const r = await supabase.auth.updateUser({ data: { temp_password: false } }); if (r.data?.user) setUser(r.data.user); }
    setSettingsMsg("Password changed.");
  }

  async function logOut() {
    // leave nothing of this account on the device: saved lessons, the offline copy of the dashboard and cached lists
    try {
      localStorage.removeItem("aa_snapshot");
      localStorage.removeItem("aa_pending_views");
      Object.keys(localStorage).filter((k) => k.startsWith("aa_open_")).forEach((k) => localStorage.removeItem(k));
    } catch {}
    try { for (const r of await listOffline()) await removeOffline(r.lessonId); } catch {}
    try { for (const k of await caches.keys()) if (k.startsWith("aivid-shell")) await caches.delete(k); } catch {}
    forgetUser();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  const percent = (course) => {
    const ls = lessonsByCourse[course.id] || [];
    if (!ls.length) return 0;
    return Math.round((ls.filter((l) => progress[l.id]?.completed).length / ls.length) * 100);
  };

  // a course with no uploaded video yet says so; the note disappears the moment a video is uploaded
  const hasVideo = (c) => c.delivery === "live" || (lessonsByCourse[c.id] || []).some((l) => l.video_path);

  const refreshOfflineList = useCallback(async () => {
    if (!user) return;
    setOfflineList((await listOffline()).filter((r) => r.userId === user.id));
  }, [user]);
  useEffect(() => { refreshOfflineList(); }, [refreshOfflineList, activeTab]);
  async function previewFile(bucket, path) {
    const w = window.open("", "_blank"); // opened first so the browser doesn't block it
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 300);
    if (error || !data) { w?.close(); return setDlMsg("This file can't be opened right now."); }
    if (w) { w.opener = null; w.location.href = data.signedUrl; } else window.location.href = data.signedUrl;
  }
  async function clearOffline() {
    if (!offlineList.length) return;
    if (!confirm(`Remove ${offlineList.length} lesson${offlineList.length === 1 ? "" : "s"} saved for offline from this device? You can save them again any time while your access is active. Files you downloaded stay where you saved them.`)) return;
    for (const r of offlineList) await removeOffline(r.lessonId);
    refreshOfflineList();
  }
  const onDownloaded = (kind, id) => setMyDownloads((d) => [...d, { item_kind: kind, item_id: id, created_at: new Date().toISOString() }]);
  const dlOf = (kind, id) => {
    const rows = myDownloads.filter((d) => d.item_kind === kind && d.item_id === id);
    return rows.length ? { count: rows.length, last: rows.map((r) => r.created_at).sort().pop() } : null;
  };
  // every file is tracked by its own id, so a student can see what they already downloaded
  const download = async (bucket, path, name, kind, id) => {
    setDlMsg("");
    try {
      await downloadPrivate(supabase, bucket, path, name);
      if (kind && id) supabase.rpc("academy_log_download", { p_kind: kind, p_id: id }).then(({ error }) => { if (!error) onDownloaded(kind, id); });
    } catch (e) { setDlMsg(e.message || "Download failed"); }
  };

  // recommended courses the student can buy straight from the empty screen
  const bundleCourse = courses.find((c) => c.slug === "complete-ai-video-bundle");
  const showBundle = bundleCourse && offers[bundleCourse.id] && !accessByCourse[bundleCourse.id];
  const recommended = courses
    .filter((c) => c.id !== bundleCourse?.id && offers[c.id] && !accessByCourse[c.id])
    .sort((x, y) => offers[x.id].price_ngn - offers[y.id].price_ngn)
    .slice(0, 3);

  // one button for every storefront card: only plans with real video behind them can be bought
  const buyButton = (o, c) => (
    <button type="button" className="dx-solid-btn" onClick={(e) => { e.stopPropagation(); setQuick(c); }}>Unlock Course →</button>
  );

  const Empty = (
    <>
      <section className="dx-empty-card dx-empty-hero">
        <div className="dx-stack" aria-hidden="true">
          <div className="dx-stack-card left"><img src={FALLBACK_THUMBS["ai-movie-starter"]} alt="" /><i /></div>
          <div className="dx-stack-card right"><img src={FALLBACK_THUMBS["complete-ai-video-bundle"]} alt="" /><i /></div>
          <div className="dx-stack-card mid"><img src={FALLBACK_THUMBS["ai-video-discovery"]} alt="" /><span className="dx-stack-mini"><Icon name="play" size={14} fill /></span><i /></div>
          <span className="dx-stack-play"><Icon name="play" size={34} fill /></span>
        </div>
        <h2>No courses yet</h2>
        <p>
          {courses.length === 0
            ? "Courses haven't been published yet. Check back soon."
            : "Your learning dashboard is empty. Choose a course or plan below to start streaming right away. Every course shows exactly how long your access lasts, plus its prompt guides and downloads."}
        </p>
        <Link href="/plans" className="dx-empty-cta">Compare all plans →</Link>
        <button type="button" className="dx-empty-link" onClick={() => go("Featured Courses")}>or browse Featured Courses →</button>
      </section>

      {(recommended.length > 0 || showBundle) && (
        <section className="dx-store">
          <div className="dx-store-head">
            <h2>Recommended courses</h2>
            <p>Pick a plan to unlock them. Your account is ready the moment payment is confirmed.</p>
          </div>
          <div className="dx-store-grid">
            {recommended.map((c) => {
              const o = offers[c.id];
              const ls = lessonsByCourse[c.id] || [];
              const total = ls.reduce((s, l) => s + (l.duration_seconds || 0), 0);
              const img = thumbUrl(supabase, c.thumbnail_path) || FALLBACK_THUMBS[c.slug];
              return (
                <article className="dx-store-card clickable" key={c.id} onClick={() => setQuick(c)}>
                  <div className="dx-store-img">
                    {img ? <MotionThumb src={img} alt={c.title} shape="wide" /> : <div className="dx-course-ph"><Icon name="play" size={30} /></div>}
                    {c.level && <span className="dx-level">{c.level}</span>}
                  </div>
                  <div className="dx-store-body">
                    <h3>{c.title}</h3>
                    <p className="dx-clamp">{c.description}</p>
                    <div className="dx-store-meta">
                      {total > 0 && <span><Icon name="clock" size={14} /> {fmtTotal(total)}</span>}
                      {ls.length > 0 && <span><Icon name="list" size={14} /> {ls.length} lesson{ls.length === 1 ? "" : "s"}</span>}
                    </div>
                    <div className="dx-store-buy">
                      <div>
                        <strong>{naira(o.price_ngn)}</strong>
                        <small>{o.title} · {o.viewing_days ? `${o.viewing_days} viewing days` : o.access_days >= LIFETIME_DAYS ? "lifetime" : `${o.access_days}-day access`}</small>
                      </div>
                      {buyButton(o, c)}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {showBundle && (() => {
            const c = bundleCourse; const o = offers[c.id];
            const img = thumbUrl(supabase, c.thumbnail_path) || FALLBACK_THUMBS[c.slug];
            return (
              <article className="dx-store-wide clickable" onClick={() => setQuick(c)}>
                <div className="dx-store-wide-img">
                  {img && <MotionThumb src={img} alt={c.title} shape="wide" />}
                  <span className="dx-level best">Best value</span>
                </div>
                <div className="dx-store-wide-body">
                  <h3>{c.title}</h3>
                  <p>Every course in one plan, with bonuses and lifetime access. The easiest way to get everything.</p>
                  <div className="dx-store-buy">
                    <div>
                      <strong>{naira(o.price_ngn)}</strong>
                      <small>{o.title} · {o.viewing_days ? `${o.viewing_days} viewing days` : o.access_days >= LIFETIME_DAYS ? "lifetime access" : `${o.access_days}-day access`}</small>
                    </div>
                    {buyButton(o, c)}
                  </div>
                </div>
              </article>
            );
          })()}
        </section>
      )}
    </>
  );

  return (
    <div className="dx">
      {quick && (() => {
        const o = offers[quick.id];
        const names = o ? (o.scope === "all" ? courses : courses.filter((x) => packageLinks.some((l) => l.package_id === o.id && l.course_id === x.id))).map((x) => x.title) : [];
        return <QuickBuy supabase={supabase} course={quick} offer={o} ready={!!o && readyIds.has(o.id)} img={thumbUrl(supabase, quick.thumbnail_path) || FALLBACK_THUMBS[quick.slug]} lessons={lessonsByCourse[quick.id] || []} noVideo={!hasVideo(quick)} planCourses={names} onClose={() => setQuick(null)} />;
      })()}
      <aside className={sidebarOpen ? "dx-sidebar open" : "dx-sidebar"}>
        <Link href="/dashboard" className="brand dx-sbrand">
          <Brand />
        </Link>
        <nav>
          {MENU.map(([icon, label]) => (
            <button key={label} className={activeTab === label ? "dx-side-link active" : "dx-side-link"} onClick={() => go(label)}>
              <Icon name={icon} size={20} /> {label}
            </button>
          ))}
          <button className="dx-side-link" onClick={logOut}><Icon name="logout" size={20} /> Log Out</button>
        </nav>

        <div className="dx-premium">
          <span className="dx-crown">♛</span>
          <h3>Go Premium</h3>
          <p>Lifetime access to every course.</p>
          <Link href="/plans" className="dx-solid-btn">Upgrade Now →</Link>
        </div>
      </aside>
      {sidebarOpen && <div className="dx-scrim" onClick={() => setSidebarOpen(false)} />}

      <div className="dx-col">
        <header className="dx-topbar">
          <button className="dx-burger" onClick={() => setSidebarOpen(!sidebarOpen)} aria-label="Menu">☰</button>
          <Link href="/dashboard" className="brand dx-topbrand">
            <Brand />
          </Link>

          <div className="dx-search" data-pop="search">
            <input
              placeholder="Search tutorials..."
              aria-label="Search tutorials"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && setQuery("")}
            />
            <Icon name="search" size={18} />
            {query.trim().length > 0 && (
              <div className="dx-pop dx-results" role="listbox">
                {results.length === 0 && <p className="dx-pop-empty">No tutorials match “{query.trim()}”.</p>}
                {results.map((r) => (
                  <button key={r.key} onClick={() => { setQuery(""); r.open(); }}>
                    <strong>{r.title}</strong>
                    <small>{r.sub}</small>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="dx-bellwrap" data-pop="bell">
            <button className="dx-bell" aria-label="Notifications" onClick={() => { setBellOpen((v) => !v); setProfileOpen(false); }}>
              <Icon name="bell" size={22} />
              {alerts.length > 0 && <i>{alerts.length}</i>}
            </button>
            {bellOpen && (
              <div className="dx-pop dx-alerts">
                <h4>Notifications</h4>
                {alerts.length === 0 && <p className="dx-pop-empty">You&apos;re all caught up.</p>}
                {alerts.map((a) => (
                  <div className="dx-alert" key={a.key}>
                    <div><strong>{a.title}</strong><small>{a.sub}</small></div>
                    {a.href
                      ? <Link href={a.href} onClick={() => setBellOpen(false)}>{a.cta}</Link>
                      : <button onClick={() => { setBellOpen(false); a.open(); }}>{a.cta}</button>}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="dx-profilewrap" data-pop="profile">
            <button className="dx-user" onClick={() => { setProfileOpen((v) => !v); setBellOpen(false); }} aria-haspopup="menu" aria-expanded={profileOpen}>
              <span className="avatar">{avatarUrl ? <img src={avatarUrl} alt="" /> : displayName[0]?.toUpperCase()}</span>
              <span className="dx-username">{displayName}</span>
              <Icon name="chevron" size={14} />
            </button>
            {profileOpen && (
              <div className="dx-pop dx-profile" role="menu">
                <div className="dx-profile-head">
                  <strong>{displayName}</strong>
                  <small>{user?.email}</small>
                </div>
                <button role="menuitem" onClick={() => { setProfileOpen(false); go("Settings"); }}>Settings</button>
                <button role="menuitem" onClick={() => { setProfileOpen(false); go("Purchases"); }}>Purchases</button>
                <button role="menuitem" onClick={() => { setProfileOpen(false); go("Support"); }}>Support</button>
                <button role="menuitem" className="danger" onClick={logOut}>Log Out</button>
              </div>
            )}
          </div>
        </header>

        {user?.user_metadata?.temp_password && (
          <div className="dx-force-pw" role="dialog" aria-modal="true" aria-labelledby="fp-title">
            <form className="dx-force-card" onSubmit={setFirstPassword}>
              <h2 id="fp-title">Create your own password</h2>
              <p>Welcome to Learn Stark AI Video Academy. The password you just used was temporary. Choose your own private password to continue. Only you will know it.</p>
              <label>New password<input type="password" value={fp1} onChange={(e) => setFp1(e.target.value)} minLength={8} autoComplete="new-password" placeholder="At least 8 characters" required autoFocus /></label>
              <label>Confirm new password<input type="password" value={fp2} onChange={(e) => setFp2(e.target.value)} minLength={8} autoComplete="new-password" placeholder="Type it again" required /></label>
              {fpMsg && <p className="dx-err" role="alert">{fpMsg}</p>}
              <button className="dx-solid-btn" disabled={fpBusy}>{fpBusy ? "Saving…" : "Save my password"}</button>
              <button type="button" className="dx-link-btn" onClick={logOut}>Log out instead</button>
            </form>
          </div>
        )}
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
                modules={modules.filter((m) => m.course_id === selected.id)}
                access={accessByCourse[selected.id]}
                progress={progress}
                onProgress={onProgress}
                allCourses={courses}
                purchasedCourses={purchasedCourses}
                onSelectCourse={openCourse}
                onBrowse={() => go("Featured Courses")}
                files={courseFiles.filter((f) => f.course_id === selected.id)}
                downloads={myDownloads}
                onDownloaded={onDownloaded}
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
                {featured.map((c) => {
                  const a = accessByCourse[c.id];
                  const img = thumbUrl(supabase, c.thumbnail_path) || FALLBACK_THUMBS[c.slug];
                  const offer = offers[c.id];
                  const isBundle = c.slug === "complete-ai-video-bundle";
                  const status = courseStatus(a);
                  return (
                    <article className="dx-course clickable" key={c.id} onClick={() => (a ? openCourse(c.id) : setQuick(c))}>
                      <div className="dx-course-imgwrap">
                        {img ? <MotionThumb src={img} alt={c.title} shape="wide" /> : <div className="dx-course-ph"><Icon name="play" size={30} /></div>}
                        {c.level && <span className="dx-level">{c.level}</span>}
                      </div>
                      <div className="dx-course-body">
                        <small className={a?.active ? "" : "dim"}>{status}</small>
                        <h3>{c.title}</h3>
                        <p className="dx-clamp">{c.description}</p>
                        {a?.active && (
                          <>
                            <div className="dx-progress-info"><span>{percent(c)}% completed</span><span>{(lessonsByCourse[c.id] || []).length} lesson{(lessonsByCourse[c.id] || []).length === 1 ? "" : "s"}</span></div>
                            <div className="dx-progress"><div style={{ width: `${percent(c)}%` }} /></div>
                          </>
                        )}
                        {!a && (offer || c.price_ngn > 0) && <div className="dx-price">{naira(offer?.price_ngn ?? c.price_ngn)}</div>}
                        {a?.active ? (
                          <button className="dx-solid-btn" onClick={(e) => { e.stopPropagation(); openCourse(c.id); }}>
                            {percent(c) === 0 ? "Start Course" : percent(c) === 100 ? "Review Course" : "Continue Course"} →
                          </button>
                        ) : a ? (
                          <Link className="dx-solid-btn" href={a.reason === "video_ended" && c.renewal_price_ngn ? `/checkout?kind=renewal&id=${c.id}` : `/checkout?kind=course&id=${c.id}`} onClick={(e) => e.stopPropagation()}>{a.reason === "video_ended" && c.renewal_price_ngn ? `Renew video — ${naira(c.renewal_price_ngn)}` : `Renew access — ${naira(c.price_ngn)}`}</Link>
                        ) : (
                          <button type="button" className="dx-solid-btn" onClick={(e) => { e.stopPropagation(); setQuick(c); }}>{isBundle ? "Get Bundle" : "Unlock Course"} →</button>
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
              <p className="muted">Each plan gives you access for a set time (a few viewing days, 31 days or lifetime). The time left is shown on every course.</p>
              {purchasedCourses.length === 0 && Empty}
              <div className="dx-course-grid">
                {purchasedCourses.map((c) => {
                  const a = accessByCourse[c.id];
                  const img = thumbUrl(supabase, c.thumbnail_path) || FALLBACK_THUMBS[c.slug];
                  return (
                    <article className="dx-course clickable" key={c.id} onClick={() => openCourse(c.id)}>
                      <div className="dx-course-imgwrap">{img ? <MotionThumb src={img} alt={c.title} shape="wide" /> : <div className="dx-course-ph"><Icon name="play" size={30} /></div>}</div>
                      <div className="dx-course-body">
                        <small>{courseStatus(a).replace("YOURS · ", "")}</small>
                        <h3>{c.title}</h3>
                        <div className="dx-progress-info">
                          <span>{percent(c)}% completed</span>
                          <span>{(lessonsByCourse[c.id] || []).length} lesson{(lessonsByCourse[c.id] || []).length === 1 ? "" : "s"}</span>
                        </div>
                        <div className="dx-progress"><div style={{ width: `${percent(c)}%` }} /></div>
                        {a.active ? (
                          <button className="dx-solid-btn" onClick={(e) => { e.stopPropagation(); openCourse(c.id); }}>
                            {percent(c) === 0 ? "Start Course" : percent(c) === 100 ? "Review Course" : "Continue Course"} →
                          </button>
                        ) : (
                          <Link className="dx-solid-btn" href={a.reason === "video_ended" && c.renewal_price_ngn ? `/checkout?kind=renewal&id=${c.id}` : `/checkout?kind=course&id=${c.id}`} onClick={(e) => e.stopPropagation()}>{a.reason === "video_ended" && c.renewal_price_ngn ? `Renew video — ${naira(c.renewal_price_ngn)}` : `Renew access — ${naira(c.price_ngn)}`}</Link>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {!loading && activeTab === "Downloads" && (() => {
            const ext = (path) => path?.match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase() || "";
            const when = (d) => (d ? `${new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} • ${new Date(d).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}` : "");
            const fmtSize = (b) => (b >= 1073741824 ? `${(b / 1073741824).toFixed(1)} GB` : b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
            const active = purchasedCourses.filter((c) => accessByCourse[c.id]?.filesActive); // PDF and downloads follow the whole window, the video may end earlier
            const imgOf = (c) => thumbUrl(supabase, c.thumbnail_path) || FALLBACK_THUMBS[c.slug];
            const rows = [];
            active.forEach((c) => {
              const img = imgOf(c);
              courseFiles.filter((f) => f.course_id === c.id).forEach((f) => {
                const e = ext(f.file_path);
                const last = dlOf("file", f.id)?.last;
                rows.push({ key: "f" + f.id, cat: e === "pdf" ? "pdf" : "other", badge: (e || "file").toUpperCase(), title: f.title, name: f.title + (e ? "." + e : ""), course: c.title, courseId: c.id, img, meta: f.size_bytes ? fmtSize(f.size_bytes) : "File", dk: "file", did: f.id, bucket: "academy-files", path: f.file_path, previewable: e === "pdf" || /^(png|jpe?g|webp|gif)$/.test(e), last, sortAt: last || f.created_at });
              });
              (lessonsByCourse[c.id] || []).forEach((l) => {
                if (l.pdf_path) { const last = dlOf("pdf", l.id)?.last; rows.push({ key: "p" + l.id, cat: "pdf", badge: "PDF", title: `${l.title} (PDF guide)`, name: `${l.title}.pdf`, course: c.title, courseId: c.id, img, meta: "PDF guide", dk: "pdf", did: l.id, bucket: "academy-files", path: l.pdf_path, previewable: true, last, sortAt: last || l.created_at }); }
              });
            });
            // lessons saved on this device so they play with no internet
            offlineList.forEach((r) => {
              const c = courses.find((x) => x.id === r.courseId);
              rows.push({ key: "o" + r.lessonId, cat: "video", offline: true, lessonId: r.lessonId, badge: "OFFLINE", title: r.title, course: c?.title || "Course", courseId: r.courseId, img: c ? imgOf(c) : null, meta: `Saved for offline · ${fmtSize(r.size)}`, last: null, sortAt: new Date(r.savedAt).toISOString(), savedAt: new Date(r.savedAt).toISOString() });
            });
            const counts = { all: rows.length, video: rows.filter((r) => r.cat === "video").length, pdf: rows.filter((r) => r.cat === "pdf").length };
            const shown = rows.filter((r) => dlFilter === "all" || r.cat === dlFilter).sort((a, b) =>
              dlSort === "name" ? a.title.localeCompare(b.title, undefined, { numeric: true })
              : dlSort === "oldest" ? new Date(a.sortAt || 0) - new Date(b.sortAt || 0)
              : new Date(b.sortAt || 0) - new Date(a.sortAt || 0));
            const TABS3 = [["all", "grid", "All Files"], ["video", "play", "Offline"], ["pdf", "doc", "PDFs"]];
            return (
              <section className="dx-dls">
                <header className="dx-dls-head">
                  <img className="dx-dls-art" src="/dl-folder.png" alt="" width="116" height="108" />
                  <span className="dx-bill-sep" aria-hidden="true" />
                  <div>
                    <span className="dx-bill-eyebrow">Your Files</span>
                    <h1 className="dx-h1">My Downloads</h1>
                    <p className="muted">Access your downloaded courses, guides and files anytime, offline.</p>
                  </div>
                </header>

                {dlMsg && <p className="dx-err">{dlMsg}</p>}

                <div className="dx-dls-bar">
                  <div className="dx-dls-tabs" role="tablist">
                    {TABS3.map(([k, icon, label]) => (
                      <button key={k} type="button" role="tab" aria-selected={dlFilter === k} className={dlFilter === k ? "active" : ""} onClick={() => setDlFilter(k)}>
                        <Icon name={icon} size={17} /> {label} ({counts[k]})
                      </button>
                    ))}
                  </div>
                  <label className="dx-dls-sort">Sort by:
                    <select value={dlSort} onChange={(e) => setDlSort(e.target.value)} aria-label="Sort downloads">
                      <option value="newest">Newest</option><option value="oldest">Oldest</option><option value="name">Name A–Z</option>
                    </select>
                  </label>
                </div>

                {shown.length === 0 ? (
                  <div className="dx-dls-empty">
                    <Icon name="download" size={28} />
                    <h3>{rows.length === 0 ? "Nothing to download yet" : "No files in this view"}</h3>
                    <p>{active.length === 0 ? "Files appear here while you have an active course." : rows.length === 0 ? "Your courses don't have extra files yet. Lessons you save for offline will show up here too." : "Try another filter above."}</p>
                  </div>
                ) : (
                  <div className="dx-dls-list">
                    {shown.map((r) => (
                      <article className="dx-dls-row" key={r.key}>
                        <div className="dx-dls-thumb">
                          {r.img ? <img src={r.img} alt="" loading="lazy" /> : <div className="dx-course-ph"><Icon name="doc" size={26} /></div>}
                          <span className="dx-dls-badge">{r.badge}</span>
                        </div>
                        <div className="dx-dls-info">
                          <h3>{r.title}</h3>
                          <p><Icon name={r.cat === "video" ? "play" : "doc"} size={14} /> {r.meta} · {r.course}</p>
                          <p><Icon name="clock" size={14} /> {r.last ? `Downloaded ${when(r.last)}${dlOf(r.dk, r.did)?.count > 1 ? ` · ${dlOf(r.dk, r.did).count}×` : ""}` : r.savedAt ? `Saved ${when(r.savedAt)}` : "Not downloaded yet"}</p>
                        </div>
                        <div className="dx-dls-actions">
                          {r.offline
                            ? <button type="button" className="dx-dl-btn" onClick={() => openCourse(r.courseId)}><Icon name="play" size={16} fill /> Play</button>
                            : <button type="button" className="dx-dl-btn" onClick={() => download(r.bucket, r.path, safeName(r.name), r.dk, r.did)}><Icon name="download" size={17} /> {r.last ? "Download again" : "Download"}</button>}
                          {!r.offline && (r.previewable
                            ? <button type="button" className="dx-dl-btn ghost" onClick={() => previewFile(r.bucket, r.path)}><Icon name="eye" size={17} /> Preview</button>
                            : <button type="button" className="dx-dl-btn ghost" onClick={() => openCourse(r.courseId)}><Icon name="eye" size={17} /> Open course</button>)}
                          <div className="dx-dls-more">
                            <button type="button" className="dx-dls-dots" aria-label="More options" aria-haspopup="menu" aria-expanded={dlMenu === r.key} onClick={() => setDlMenu(dlMenu === r.key ? null : r.key)}><Icon name="dots" size={20} /></button>
                            {dlMenu === r.key && (
                              <div className="dx-pop dx-dls-menu" role="menu" onMouseLeave={() => setDlMenu(null)}>
                                <button role="menuitem" onClick={() => { setDlMenu(null); openCourse(r.courseId); }}>Open course</button>
                                {r.offline && <button role="menuitem" className="danger" onClick={async () => { setDlMenu(null); await removeOffline(r.lessonId); refreshOfflineList(); }}>Remove from this device</button>}
                              </div>
                            )}
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}

                <div className="dx-dls-foot">
                  <span className="dx-dls-check"><Icon name="check" size={18} /></span>
                  <p>Keep your downloads safe. Access them anytime, even without an internet connection.{offlineList.length > 0 && <small> {offlineList.length} lesson{offlineList.length === 1 ? "" : "s"} saved on this device.</small>}</p>
                  <button type="button" className="dx-dl-btn ghost" onClick={clearOffline} disabled={offlineList.length === 0} title="Removes lessons saved for offline from this device"><Icon name="trash" size={16} /> Clear All</button>
                </div>
              </section>
            );
          })()}

          {!loading && activeTab === "Purchases" && (() => {
            const paid = orders.filter((o) => o.status === "paid");
            const lastPaid = paid.map((o) => o.paid_at).filter(Boolean).sort().pop();
            const liveP = purchases.filter((p) => new Date(p.expires_at) > new Date()).sort((a, b) => new Date(b.purchased_at) - new Date(a.purchased_at));
            const planNow = (() => {
              const p = liveP[0] || [...purchases].sort((a, b) => new Date(b.purchased_at) - new Date(a.purchased_at))[0];
              if (!p) return "None";
              const o = orders.find((x) => x.id === p.order_id);
              return (o?.kind === "package" && packageNames[o.package_id]) || courses.find((c) => c.id === p.course_id)?.title || "Course";
            })();
            const anyActive = purchasedCourses.some((c) => accessByCourse[c.id]?.active);
            const stats = [
              ["cart", String(paid.length), "Total Purchases"],
              ["calendar", lastPaid ? new Date(lastPaid).toLocaleDateString("en-GB", { month: "short", year: "numeric" }) : "None yet", "Last Purchase"],
              ["crown", planNow, "Current Plan"],
              ["shield", purchases.length === 0 ? "Inactive" : anyActive ? "Active" : "Expired", "Subscription Status"]
            ];
            return (
              <section className="dx-bill">
                <header className="dx-bill-head">
                  <img className="dx-bill-art" src="/bill-head.png" alt="" width="124" height="117" />
                  <span className="dx-bill-sep" aria-hidden="true" />
                  <div>
                    <span className="dx-bill-eyebrow">Billing</span>
                    <h1 className="dx-h1">Purchases</h1>
                    <p className="muted">View your purchase history and manage your subscriptions.</p>
                  </div>
                </header>

                <div className="dx-bill-stats">
                  {stats.map(([icon, value, label]) => (
                    <div className="dx-bill-stat" key={label}>
                      <span className="dx-bill-sicon"><Icon name={icon} size={20} /></span>
                      <div><b className={label === "Subscription Status" && value === "Active" ? "ok" : ""}>{value}</b><small>{label}</small></div>
                    </div>
                  ))}
                </div>

                {purchases.length === 0 ? (
                  <div className="dx-bill-empty">
                    <img className="dx-bag-art" src="/bill-bag.png" alt="" width="420" height="212" />
                    <h2>No Purchases Yet</h2>
                    <p>Explore our premium courses and start your AI learning journey today.</p>
                    <button type="button" className="dx-bill-cta" onClick={() => go("Featured Courses")}>Browse Courses <span aria-hidden="true">→</span></button>
                  </div>
                ) : (
                  <div className="dx-file-list">
                    {purchases.map((p) => {
                      const c = courses.find((x) => x.id === p.course_id);
                      const live = new Date(p.expires_at) > new Date();
                      return (
                        <div className="dx-file" key={p.id}>
                          <div>
                            <h3>{c?.title || "Course"}</h3>
                            <p>Bought {fmtDate(p.purchased_at)} · {live ? (isLifetime(p.expires_at) ? (packageScope[p.package_id] === "all" ? "lifetime access" : "full access, no end date (gift)") : p.video_expires_at ? `video until ${fmtDate(p.video_expires_at)} · PDF and downloads until ${fmtDate(p.expires_at)}` : `expires ${fmtDate(p.expires_at)}`) : `expired ${fmtDate(p.expires_at)}`}</p>
                            {(() => {
                              const o = orders.find((x) => x.id === p.order_id);
                              return o ? <p className="dx-ref">{o.kind === "package" ? `${packageNames[o.package_id] || "Plan"} · ` : ""}{naira(o.amount_ngn)} · ref {o.reference}</p> : null;
                            })()}
                          </div>
                          <span className={live ? "dx-pill ok" : "dx-pill off"}>{live ? "Active" : "Expired"}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })()}

          {!loading && activeTab === "Support" && (
            <section className="dx-set">
              <header className="dx-dls-head">
                <span className="dx-bill-icon">
                  <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 14v-2a8 8 0 0 1 16 0v2" /><path d="M4 14h3v5H4zM17 14h3v5h-3z" /><path d="M20 19c0 2-2 3-5 3" /></svg>
                </span>
                <span className="dx-bill-sep" aria-hidden="true" />
                <div>
                  <span className="dx-bill-eyebrow">Help</span>
                  <h1 className="dx-h1">Support</h1>
                  <p className="muted">Questions about a course or a payment? We reply within 2 working days.</p>
                </div>
              </header>
              <SupportCenter
                supabase={supabase}
                userId={user?.id}
                messages={myMessages}
                onSent={load}
                accountEmail={user?.email}
                payments={orders.filter((o) => o.status === "paid").slice(0, 8).map((o) => ({ ...o, title: o.kind === "package" ? packageNames[o.package_id] || "Plan" : "Course" }))}
              />
            </section>
          )}

          {!loading && activeTab === "Settings" && (
            <section className="dx-set">
              <header className="dx-dls-head">
                <span className="dx-bill-icon">
                  <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={"M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 13a7.5 7.5 0 0 0 0-2l2-1.5-2-3.4-2.3.9a7.6 7.6 0 0 0-1.7-1L15 3.5h-4l-.4 2.5a7.6 7.6 0 0 0-1.7 1l-2.3-.9-2 3.4 2 1.5a7.5 7.5 0 0 0 0 2l-2 1.5 2 3.4 2.3-.9a7.6 7.6 0 0 0 1.7 1l.4 2.5h4l.4-2.5a7.6 7.6 0 0 0 1.7-1l2.3.9 2-3.4z"} /></svg>
                </span>
                <span className="dx-bill-sep" aria-hidden="true" />
                <div>
                  <span className="dx-bill-eyebrow">Account</span>
                  <h1 className="dx-h1">Settings</h1>
                  <p className="muted">Manage your profile, photo, password and offline lessons.</p>
                </div>
              </header>
              {settingsMsg && <p className="dx-ok" role="status">{settingsMsg}</p>}

              <div className="dx-set-grid">
                <div className="dx-set-card">
                  <h3><Icon name="users" size={18} /> Profile</h3>
                  <div className="dx-photo">
                    <span className="dx-photo-img">{avatarUrl ? <img src={avatarUrl} alt="Your profile photo" /> : <b>{displayName[0]?.toUpperCase()}</b>}</span>
                    <div>
                      <strong>Profile photo</strong>
                      <p>A square picture works best. JPG, PNG or WebP.</p>
                      <div className="dx-photo-actions">
                        <label className="dx-dl-btn dx-photo-pick" aria-disabled={avatarBusy}>
                          {avatarBusy ? "Uploading…" : avatarUrl ? "Change photo" : "Upload photo"}
                          <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={avatarBusy} onChange={(e) => { uploadAvatar(e.target.files[0]); e.target.value = ""; }} />
                        </label>
                        {avatarUrl && <button type="button" className="dx-dl-btn ghost" disabled={avatarBusy} onClick={removeAvatar}>Remove</button>}
                      </div>
                    </div>
                  </div>
                  <form className="dx-set-form" onSubmit={saveName}>
                    <label>Your name<input value={nameDraft || displayName} onChange={(e) => setNameDraft(e.target.value)} maxLength={80} /></label>
                    <label>Email<input value={user?.email || ""} readOnly aria-readonly="true" /></label>
                    <button className="dx-dl-btn">Save name</button>
                  </form>
                </div>

                <div className="dx-set-card">
                  <h3><Icon name="shield" size={18} /> Security</h3>
                  <form className="dx-set-form" onSubmit={savePassword}>
                    <label>Current password<input type="password" value={oldPw} onChange={(e) => setOldPw(e.target.value)} autoComplete="current-password" placeholder="Your current password" required /></label>
                    <label>New password<input type="password" value={pw} onChange={(e) => setPw(e.target.value)} minLength={8} autoComplete="new-password" placeholder="At least 8 characters" required /></label>
                    <p className="dx-help">Forgot it? Sign out, then use “Forgot password?” on the sign in page.</p>
                    <button className="dx-dl-btn">Change password</button>
                  </form>
                </div>

                <div className="dx-set-card">
                  <h3><Icon name="download" size={18} /> Offline lessons</h3>
                  <p className="dx-set-note">Lessons you save for offline are kept on this device and play without internet until your access ends. Signing out removes them from this device.</p>
                  <div className="dx-set-stat"><b>{offlineList.length}</b><span>lesson{offlineList.length === 1 ? "" : "s"} saved on this device</span></div>
                  <div className="dx-photo-actions">
                    <button type="button" className="dx-dl-btn ghost" onClick={() => go("Downloads")}>View downloads</button>
                    <button type="button" className="dx-dl-btn ghost" onClick={clearOffline} disabled={offlineList.length === 0}><Icon name="trash" size={16} /> Clear all</button>
                  </div>
                  <OfflineCheck userId={user?.id} />
                </div>

                <div className="dx-set-card">
                  <h3><Icon name="headset" size={18} /> Help</h3>
                  <p className="dx-set-note">Questions about a course or a payment? Our team replies within 2 working days.</p>
                  <div className="dx-photo-actions">
                    <button type="button" className="dx-dl-btn" onClick={() => go("Support")}>Contact support</button>
                    <button type="button" className="dx-dl-btn ghost" onClick={() => go("Purchases")}>My purchases</button>
                  </div>
                </div>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
