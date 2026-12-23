"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Icon from "@/components/Icon";
import { useLive } from "@/lib/live";
import VideosTab from "@/components/admin/VideosTab";
import CoursesTab from "@/components/admin/CoursesTab";
import PlansTab from "@/components/admin/PlansTab";
import SalesTab from "@/components/admin/SalesTab";
import InboxTab from "@/components/admin/InboxTab";
import "../dashboard/dashboard.css";
import "./admin.css";

const TABS = [
  ["videos", "Videos", "play"],
  ["courses", "Courses", "list"],
  ["plans", "Plans", "star"],
  ["sales", "Sales", "cart"],
  ["inbox", "Support", "headset"]
];

export default function Admin() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [state, setState] = useState("loading"); // loading | denied | ok
  const [tab, setTab] = useState("videos");
  const [data, setData] = useState({ courses: [], lessons: [], packages: [], pkgCourses: [], orders: [], files: [], tiers: [], readyIds: [], downloads: [], messages: [], modules: [], modulesReady: false, contentIds: [], trash: [], showcase: [] });
  const [toast, setToast] = useState(null);
  const toastTimer = useRef();

  // one place for every "saved / failed" message
  const say = useCallback((text, kind = "ok") => {
    clearTimeout(toastTimer.current);
    setToast({ text, kind });
    toastTimer.current = setTimeout(() => setToast(null), kind === "error" ? 9000 : 4500);
  }, []);

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return router.replace("/login?next=/admin");
    const { data: admin } = await supabase.from("academy_admins").select("user_id").eq("user_id", user.id).maybeSingle();
    if (!admin) return setState("denied");
    const [c, l, pk, pc, o, cf, lt, rd, dl, sm, md, lc, tr, sc] = await Promise.all([
      supabase.from("academy_courses").select("*").order("price_ngn").order("created_at"),
      supabase.from("academy_lessons").select("*").order("position"),
      supabase.from("academy_packages").select("*").order("price_ngn"),
      supabase.from("academy_package_courses").select("*"),
      supabase.from("academy_orders").select("*").order("created_at", { ascending: false }).limit(50),
      supabase.from("academy_course_files").select("*").order("position"),
      supabase.from("academy_lesson_packages").select("*"),
      supabase.rpc("academy_ready_packages"),
      supabase.rpc("academy_download_report"),
      supabase.from("academy_support_messages").select("*").order("created_at", { ascending: false }).limit(200),
      supabase.from("academy_modules").select("*").order("position"),
      supabase.from("academy_lesson_content").select("lesson_id"),
      supabase.from("academy_trash").select("id,kind,title,summary,deleted_at").order("deleted_at", { ascending: false }),
      supabase.from("academy_showcase").select("*").order("position")
    ]);
    setData({
      courses: c.data || [], lessons: l.data || [], packages: pk.data || [], pkgCourses: pc.data || [],
      orders: o.data || [], files: cf.data || [], tiers: lt.data || [], readyIds: rd.data || [], downloads: dl.data || [], messages: sm.data || [],
      // modules exist only after the modules migration has been applied; until then the admin simply hides the module tools
      modules: md.error ? [] : md.data || [], modulesReady: !md.error,
      contentIds: lc.error ? [] : (lc.data || []).map((r) => r.lesson_id),
      trash: tr.error ? [] : tr.data || [],
      showcase: sc.error ? [] : sc.data || [] // empty until the showcase migration is applied
    });
    setState("ok");
  }, [supabase, router]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const h = window.location.hash.replace("#", "");
    if (TABS.some(([k]) => k === h)) setTab(h);
  }, []);
  const go = (k) => { setTab(k); history.replaceState(null, "", `#${k}`); };

  // uploads, payments and edits show up without refreshing
  useLive(supabase, ["academy_orders", "academy_courses", "academy_lessons", "academy_packages", "academy_package_courses", "academy_course_files", "academy_lesson_packages", "academy_downloads", "academy_support_messages"], () => state === "ok" && load());

  if (state === "loading") return <div className="adm"><p className="muted">Loading…</p></div>;
  if (state === "denied") notFound(); // not an admin: the page simply does not exist for you

  const ctx = { supabase, say, reload: load, ...data };
  const openCount = data.messages.filter((m) => m.status === "open").length;

  return (
    <div className="adm">
      <header className="adm-head">
        <div>
          <span className="section-label">ADMIN</span>
          <h1>Manage your academy</h1>
        </div>
        <Link href="/dashboard" className="dx-outline-btn"><Icon name="back" size={16} /> Back to site</Link>
      </header>

      <nav className="adm-tabs" aria-label="Admin sections">
        {TABS.map(([k, label, icon]) => (
          <button key={k} type="button" className={tab === k ? "active" : ""} onClick={() => go(k)}>
            <Icon name={icon} size={16} /> {label}{k === "inbox" && openCount > 0 && <span className="adm-count">{openCount}</span>}
          </button>
        ))}
      </nav>

      {toast && <div className={toast.kind === "error" ? "adm-toast error" : "adm-toast"} role="status">{toast.text}</div>}

      {tab === "videos" && <VideosTab ctx={ctx} />}
      {tab === "courses" && <CoursesTab ctx={ctx} />}
      {tab === "plans" && <PlansTab ctx={ctx} />}
      {tab === "sales" && <SalesTab ctx={ctx} />}
      {tab === "inbox" && <InboxTab ctx={ctx} />}
    </div>
  );
}
