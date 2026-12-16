"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Icon from "@/components/Icon";
import { useLive } from "@/lib/live";
import { naira, fmtDuration, slugify, safeName, uploadWithProgress, readVideoDuration, LIFETIME_DAYS } from "@/lib/academy";
import "../dashboard/dashboard.css";
import "./admin.css";

export default function Admin() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [state, setState] = useState("loading"); // loading | denied | ok
  const [courses, setCourses] = useState([]);
  const [lessons, setLessons] = useState([]);
  const [packages, setPackages] = useState([]);
  const [pkgCourses, setPkgCourses] = useState([]);
  const [orders, setOrders] = useState([]);
  const [badge, setBadge] = useState("");
  const [eDesc, setEDesc] = useState("");
  const [eOutcomes, setEOutcomes] = useState("");
  const [eBadge, setEBadge] = useState("");
  const [eLevel, setELevel] = useState("");
  const [ePreview, setEPreview] = useState(null);
  const [saving, setSaving] = useState(false);
  const [pkgTitle, setPkgTitle] = useState("");
  const [pkgDesc, setPkgDesc] = useState("");
  const [pkgPrice, setPkgPrice] = useState("");
  const [pkgDays, setPkgDays] = useState(31);
  const [pkgScope, setPkgScope] = useState("selected");
  const [pkgLifetime, setPkgLifetime] = useState(false);
  const [pkgViewing, setPkgViewing] = useState("");
  const [pkgPick, setPkgPick] = useState([]);
  const [openId, setOpenId] = useState(null);
  const [msg, setMsg] = useState("");

  // new course
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [days, setDays] = useState(31);
  const [allowDownload, setAllowDownload] = useState(false);
  const [thumb, setThumb] = useState(null);
  const [creating, setCreating] = useState(false);

  // new lesson
  const [lTitle, setLTitle] = useState("");
  const [lVideo, setLVideo] = useState(null);
  const [lPdf, setLPdf] = useState(null);
  const [lPreview, setLPreview] = useState(false);
  const [files, setFiles] = useState([]);
  const [watchId, setWatchId] = useState(null);
  const [watchUrl, setWatchUrl] = useState(null);
  const [tiers, setTiers] = useState([]); // academy_lesson_packages rows
  const [lTiers, setLTiers] = useState([]); // plans ticked for a new lesson (none = every plan)
  const [fileTitle, setFileTitle] = useState("");
  const [fileObj, setFileObj] = useState(null);
  const [upload, setUpload] = useState(null); // {label, pct}

  // grant access
  const [email, setEmail] = useState("");

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return router.replace("/login?next=/admin");
    const { data: admin } = await supabase.from("academy_admins").select("user_id").maybeSingle();
    if (!admin) return setState("denied");
    const [c, l, pk, pc, o, cf, lt] = await Promise.all([
      supabase.from("academy_courses").select("*").order("created_at", { ascending: false }),
      supabase.from("academy_lessons").select("*").order("position"),
      supabase.from("academy_packages").select("*").order("created_at", { ascending: false }),
      supabase.from("academy_package_courses").select("*"),
      supabase.from("academy_orders").select("*").order("created_at", { ascending: false }).limit(25),
      supabase.from("academy_course_files").select("*").order("position"),
      supabase.from("academy_lesson_packages").select("*")
    ]);
    setCourses(c.data || []);
    setLessons(l.data || []);
    setFiles(cf.data || []);
    setTiers(lt.data || []);
    setPackages(pk.data || []);
    setPkgCourses(pc.data || []);
    setOrders(o.data || []);
    setState("ok");
  }, [supabase, router]);

  useEffect(() => { load(); }, [load]);

  // new payments, uploads and edits appear without refreshing
  useLive(supabase, ["academy_orders", "academy_courses", "academy_lessons", "academy_packages", "academy_package_courses", "academy_course_files", "academy_lesson_packages"], () => state === "ok" && load());

  const open = courses.find((c) => c.id === openId);
  useEffect(() => {
    const c = courses.find((x) => x.id === openId);
    if (!c) return;
    setEDesc(c.description || "");
    setEOutcomes((c.outcomes || []).join("\n"));
    setEBadge(c.badge || "");
    setELevel(c.level || "");
    setEPreview(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId, courses.length]);
  const openLessons = lessons.filter((l) => l.course_id === openId);
  const openFiles = files.filter((f) => f.course_id === openId);
  const coursePlans = packages.filter((pk) => pk.scope === "all" || pkgCourses.some((x) => x.package_id === pk.id && x.course_id === openId));
  const tiersOf = (lessonId) => tiers.filter((t) => t.lesson_id === lessonId).map((t) => t.package_id);
  const watching = openLessons.find((l) => l.id === watchId) || openLessons.find((l) => l.video_path) || null;
  useEffect(() => {
    let off = false;
    setWatchUrl(null);
    if (!watching?.video_path) return;
    supabase.storage.from("academy-videos").createSignedUrl(watching.video_path, 3600).then(({ data }) => { if (!off && data) setWatchUrl(data.signedUrl); });
    return () => { off = true; };
  }, [supabase, watching?.id, watching?.video_path]);
  // tick "free preview" by default for the very first lesson of a course
  useEffect(() => { setLPreview(openLessons.length === 0); }, [openId, openLessons.length]);

  async function createCourse(e) {
    e.preventDefault();
    setMsg("");
    const priceNum = parseInt(price, 10);
    if (!title.trim() || Number.isNaN(priceNum) || priceNum < 0) return setMsg("Enter a title and a price in naira.");
    setCreating(true);
    try {
      let thumbnail_path = null;
      const slug = `${slugify(title)}-${Math.random().toString(36).slice(2, 6)}`;
      if (thumb) {
        thumbnail_path = `${slug}/${safeName(thumb.name)}`;
        await uploadWithProgress(supabase, "academy-thumbs", thumbnail_path, thumb);
      }
      const { data, error } = await supabase.from("academy_courses").insert({
        slug, title: title.trim(), description: description.trim(), price_ngn: priceNum,
        access_days: Number(days) || 31, allow_download: allowDownload, thumbnail_path, published: false, badge: badge.trim() || null
      }).select().single();
      if (error) throw error;
      setTitle(""); setDescription(""); setPrice(""); setThumb(null); setBadge("");
      setOpenId(data.id);
      await load();
      setMsg("Course created. Add lessons below, then publish it.");
    } catch (err) {
      setMsg(err.message);
    }
    setCreating(false);
  }

  async function saveDetails(e) {
    e.preventDefault();
    setMsg("");
    setSaving(true);
    try {
      let preview_path = open.preview_path || null;
      if (ePreview) {
        preview_path = `${open.id}/${Date.now()}-${safeName(ePreview.name)}`;
        setUpload({ label: `Uploading preview ${ePreview.name}`, pct: 0 });
        await uploadWithProgress(supabase, "academy-previews", preview_path, ePreview, (pct) => setUpload({ label: `Uploading preview ${ePreview.name}`, pct }));
        setUpload(null);
        if (open.preview_path) await supabase.storage.from("academy-previews").remove([open.preview_path]);
      }
      const outcomes = eOutcomes.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 12);
      const { error } = await supabase.from("academy_courses").update({
        description: eDesc.trim(), outcomes, badge: eBadge.trim() || null, level: eLevel || null, preview_path
      }).eq("id", open.id);
      if (error) throw error;
      setMsg("Course details saved.");
      await load();
    } catch (err) {
      setUpload(null);
      setMsg(`Could not save: ${err.message}. (Free Supabase plans limit each file to 50 MB.)`);
    }
    setSaving(false);
  }

  async function removePreview() {
    if (!open.preview_path || !confirm("Remove the free preview video?")) return;
    await supabase.storage.from("academy-previews").remove([open.preview_path]);
    const { error } = await supabase.from("academy_courses").update({ preview_path: null }).eq("id", open.id);
    setMsg(error ? error.message : "Preview removed.");
    load();
  }

  async function addLesson(e) {
    e.preventDefault();
    setMsg("");
    if (!lTitle.trim()) return setMsg("Give the lesson a title.");
    if (!lVideo) return setMsg("Choose a video file.");
    if (lVideo.size > 50 * 1048576 && !confirm(`This video is ${(lVideo.size / 1048576).toFixed(0)} MB. The Free Supabase plan only accepts files up to 50 MB, so the upload will probably be refused.\n\nTip: compress it first (HandBrake works well), or upgrade your Supabase plan.\n\nTry the upload anyway?`)) return;
    const lessonId = crypto.randomUUID();
    try {
      setUpload({ label: "Reading video…", pct: 0 });
      const duration = await readVideoDuration(lVideo);
      const videoPath = `${openId}/${lessonId}/${safeName(lVideo.name)}`;
      setUpload({ label: `Uploading ${lVideo.name}`, pct: 0 });
      await uploadWithProgress(supabase, "academy-videos", videoPath, lVideo, (p) => setUpload({ label: `Uploading ${lVideo.name}`, pct: p }));
      let pdfPath = null;
      if (lPdf) {
        pdfPath = `${openId}/${lessonId}/${safeName(lPdf.name)}`;
        setUpload({ label: `Uploading ${lPdf.name}`, pct: 0 });
        await uploadWithProgress(supabase, "academy-files", pdfPath, lPdf, (p) => setUpload({ label: `Uploading ${lPdf.name}`, pct: p }));
      }
      const { error } = await supabase.from("academy_lessons").insert({
        id: lessonId, course_id: openId, position: openLessons.length + 1, title: lTitle.trim(),
        duration_seconds: duration, video_path: videoPath, pdf_path: pdfPath, is_preview: lPreview
      });
      if (error) throw error;
      if (lTiers.length) {
        const { error: e3 } = await supabase.from("academy_lesson_packages").insert(lTiers.map((package_id) => ({ lesson_id: lessonId, package_id })));
        if (e3) throw e3;
      }
      setLTitle(""); setLVideo(null); setLPdf(null); setLTiers([]);
      e.target.reset();
      setMsg("Lesson added.");
      await load();
    } catch (err) {
      setMsg(`Upload failed: ${err.message}. (Free Supabase plans limit each file to 50 MB.)`);
    }
    setUpload(null);
  }

  // plan chips: nothing ticked means the lesson is in every plan
  async function toggleTier(l, pkgId) {
    const cur = tiersOf(l.id);
    if (cur.includes(pkgId)) {
      const { error } = await supabase.from("academy_lesson_packages").delete().eq("lesson_id", l.id).eq("package_id", pkgId);
      if (error) setMsg(error.message);
    } else {
      const { error } = await supabase.from("academy_lesson_packages").insert({ lesson_id: l.id, package_id: pkgId });
      if (error) setMsg(error.message);
    }
    load();
  }
  async function allPlans(l) {
    const { error } = await supabase.from("academy_lesson_packages").delete().eq("lesson_id", l.id);
    setMsg(error ? error.message : `“${l.title}” is now in every plan.`);
    load();
  }
  async function move(l, dir) {
    const list = openLessons;
    const i = list.findIndex((x) => x.id === l.id);
    const o = list[i + dir];
    if (!o) return;
    const [a, b] = await Promise.all([
      supabase.from("academy_lessons").update({ position: o.position }).eq("id", l.id),
      supabase.from("academy_lessons").update({ position: l.position }).eq("id", o.id)
    ]);
    if (a.error || b.error) setMsg((a.error || b.error).message);
    load();
  }
  async function replaceVideo(l, file) {
    if (!file) return;
    if (file.size > 50 * 1048576 && !confirm(`This video is ${(file.size / 1048576).toFixed(0)} MB. The Free Supabase plan only accepts files up to 50 MB. Try anyway?`)) return;
    setMsg("");
    try {
      setUpload({ label: "Reading video…", pct: 0 });
      const duration = await readVideoDuration(file);
      const path = `${l.course_id}/${l.id}/${Date.now()}-${safeName(file.name)}`;
      await uploadWithProgress(supabase, "academy-videos", path, file, (p) => setUpload({ label: `Uploading ${file.name}`, pct: p }));
      const { error } = await supabase.from("academy_lessons").update({ video_path: path, duration_seconds: duration }).eq("id", l.id);
      if (error) throw error;
      if (l.video_path) await supabase.storage.from("academy-videos").remove([l.video_path]);
      setMsg(`Video replaced for “${l.title}”.`);
      await load();
    } catch (err) { setMsg(`Upload failed: ${err.message}`); }
    setUpload(null);
  }
  async function removeVideoOnly(l) {
    if (!l.video_path || !confirm(`Delete the video from “${l.title}”? The lesson stays so you can upload a new one.`)) return;
    await supabase.storage.from("academy-videos").remove([l.video_path]);
    const { error } = await supabase.from("academy_lessons").update({ video_path: null, duration_seconds: null }).eq("id", l.id);
    setMsg(error ? error.message : "Video deleted.");
    load();
  }

  async function togglePreview(l) {
    const { error } = await supabase.from("academy_lessons").update({ is_preview: !l.is_preview }).eq("id", l.id);
    setMsg(error ? error.message : l.is_preview ? "Lesson is no longer a free preview." : "Lesson is now a free preview.");
    load();
  }

  async function addFile(e) {
    e.preventDefault();
    setMsg("");
    if (!fileObj) return setMsg("Choose a file.");
    const id = crypto.randomUUID();
    try {
      const path = `${openId}/files/${id}/${safeName(fileObj.name)}`;
      setUpload({ label: `Uploading ${fileObj.name}`, pct: 0 });
      await uploadWithProgress(supabase, "academy-files", path, fileObj, (p) => setUpload({ label: `Uploading ${fileObj.name}`, pct: p }));
      const { error } = await supabase.from("academy_course_files").insert({
        id, course_id: openId, title: (fileTitle.trim() || fileObj.name.replace(/\.[^.]+$/, "")), file_path: path, size_bytes: fileObj.size, position: openFiles.length + 1
      });
      if (error) throw error;
      setFileTitle(""); setFileObj(null); e.target.reset();
      setMsg("File added to the course downloads.");
      await load();
    } catch (err) {
      setMsg(`Upload failed: ${err.message}. (Free Supabase plans limit each file to 50 MB.)`);
    }
    setUpload(null);
  }

  async function removeFile(f) {
    if (!confirm(`Delete "${f.title}"?`)) return;
    await supabase.storage.from("academy-files").remove([f.file_path]);
    const { error } = await supabase.from("academy_course_files").delete().eq("id", f.id);
    setMsg(error ? error.message : "File deleted.");
    load();
  }

  async function removeLesson(l) {
    if (!confirm(`Delete lesson "${l.title}" and its files?`)) return;
    const vids = l.video_path ? [l.video_path] : [];
    const pdfs = l.pdf_path ? [l.pdf_path] : [];
    if (vids.length) await supabase.storage.from("academy-videos").remove(vids);
    if (pdfs.length) await supabase.storage.from("academy-files").remove(pdfs);
    const { error } = await supabase.from("academy_lessons").delete().eq("id", l.id);
    setMsg(error ? error.message : "Lesson deleted.");
    load();
  }

  async function togglePublish(c) {
    const { error } = await supabase.from("academy_courses").update({ published: !c.published }).eq("id", c.id);
    setMsg(error ? error.message : c.published ? "Course unpublished." : "Course published — students can now see it.");
    load();
  }

  async function removeCourse(c) {
    if (!confirm(`Delete "${c.title}", all its lessons and purchases? This can't be undone.`)) return;
    const ls = lessons.filter((l) => l.course_id === c.id);
    const vids = ls.map((l) => l.video_path).filter(Boolean);
    const pdfs = ls.map((l) => l.pdf_path).filter(Boolean);
    if (vids.length) await supabase.storage.from("academy-videos").remove(vids);
    if (pdfs.length) await supabase.storage.from("academy-files").remove(pdfs);
    const { error } = await supabase.from("academy_courses").delete().eq("id", c.id);
    setMsg(error ? error.message : "Course deleted.");
    if (openId === c.id) setOpenId(null);
    load();
  }

  async function createPackage(e) {
    e.preventDefault();
    setMsg("");
    const priceNum = parseInt(pkgPrice, 10);
    if (!pkgTitle.trim() || !(priceNum > 0)) return setMsg("Enter a package title and a price above zero.");
    if (pkgScope === "selected" && pkgPick.length === 0) return setMsg("Tick at least one course, or choose “All courses”.");
    const { data, error } = await supabase.from("academy_packages").insert({
      slug: `${slugify(pkgTitle)}-${Math.random().toString(36).slice(2, 6)}`,
      title: pkgTitle.trim(), description: pkgDesc.trim(), price_ngn: priceNum,
      access_days: pkgLifetime ? LIFETIME_DAYS : Number(pkgDays) || 31, scope: pkgScope, viewing_days: pkgViewing ? Number(pkgViewing) : null, published: false
    }).select().single();
    if (error) return setMsg(error.message);
    if (pkgScope === "selected") {
      const { error: e2 } = await supabase.from("academy_package_courses").insert(pkgPick.map((course_id) => ({ package_id: data.id, course_id })));
      if (e2) return setMsg(e2.message);
    }
    setPkgTitle(""); setPkgDesc(""); setPkgPrice(""); setPkgPick([]);
    setMsg("Package created. Publish it to put it on the pricing section.");
    load();
  }

  async function togglePackage(pk) {
    const { error } = await supabase.from("academy_packages").update({ published: !pk.published }).eq("id", pk.id);
    setMsg(error ? error.message : pk.published ? "Package unpublished." : "Package published.");
    load();
  }

  async function removePackage(pk) {
    if (!confirm(`Delete package "${pk.title}"? Past purchases stay valid.`)) return;
    const { error } = await supabase.from("academy_packages").delete().eq("id", pk.id);
    setMsg(error ? error.message : "Package deleted.");
    load();
  }

  async function grant(e) {
    e.preventDefault();
    setMsg("");
    const { data, error } = await supabase.rpc("academy_grant_access", { p_email: email.trim(), p_course: openId });
    if (error) return setMsg(error.message);
    setMsg(`Access granted to ${email.trim()} until ${new Date(data).toLocaleDateString("en-GB")}.`);
    setEmail("");
  }

  if (state === "loading") return <div className="adm"><p className="muted">Loading…</p></div>;
  if (state === "denied") notFound(); // not an admin: the page simply does not exist for you

  return (
    <div className="adm">
      <header className="adm-head">
        <div>
          <span className="section-label">ADMIN</span>
          <h1>Courses &amp; lessons</h1>
        </div>
        <Link href="/dashboard" className="dx-outline-btn"><Icon name="back" size={16} /> Dashboard</Link>
      </header>

      {msg && <p className="adm-msg" role="status">{msg}</p>}

      <section className="adm-card">
        <h2>New course</h2>
        <form onSubmit={createCourse} className="adm-form">
          <label>Title<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="AI Movie Creation: From Idea to Hollywood Scene" required /></label>
          <label>Description<textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} /></label>
          <div className="adm-row">
            <label>Price (₦)<input type="number" min="0" value={price} onChange={(e) => setPrice(e.target.value)} required /></label>
            <label>Access (days)<input type="number" min="1" value={days} onChange={(e) => setDays(e.target.value)} /></label>
            <label>Thumbnail<input type="file" accept="image/*" onChange={(e) => setThumb(e.target.files[0] || null)} /></label>
          </div>
          <label>Tag on the course card (optional)<input value={badge} onChange={(e) => setBadge(e.target.value)} maxLength={24} placeholder="Best Seller" /></label>
          <label className="adm-check">
            <input type="checkbox" checked={allowDownload} onChange={(e) => setAllowDownload(e.target.checked)} />
            Let students download the MP4s (they could then keep them after access ends)
          </label>
          <button className="dx-solid-btn" disabled={creating}>{creating ? "Creating…" : "Create course"}</button>
        </form>
      </section>

      <section className="adm-card">
        <h2>Your courses</h2>
        {courses.length === 0 && <p className="muted">No courses yet. Create one above.</p>}
        <div className="dx-file-list">
          {courses.map((c) => (
            <div className={openId === c.id ? "dx-file adm-open" : "dx-file"} key={c.id}>
              <div>
                <h3>{c.title}</h3>
                <p>{naira(c.price_ngn)} · {c.access_days} days · {lessons.filter((l) => l.course_id === c.id).length} lessons · {c.published ? "Published" : "Draft"}</p>
              </div>
              <button className="dx-outline-btn" onClick={() => setOpenId(openId === c.id ? null : c.id)}>{openId === c.id ? "Close" : "Manage"}</button>
              <button className="dx-outline-btn" onClick={() => togglePublish(c)}>{c.published ? "Unpublish" : "Publish"}</button>
              <button className="adm-icon-btn" onClick={() => removeCourse(c)} aria-label="Delete course"><Icon name="trash" size={18} /></button>
            </div>
          ))}
        </div>
      </section>

      <section className="adm-card">
        <h2>Packages</h2>
        <p className="muted">A package sells access to several courses (or every published course) at one price. These fill the pricing section on the home page.</p>
        <div className="dx-file-list">
          {packages.length === 0 && <p className="muted">No packages yet.</p>}
          {packages.map((pk) => (
            <div className="dx-file" key={pk.id}>
              <div>
                <h3>{pk.title}</h3>
                <p>{naira(pk.price_ngn)} · {pk.access_days >= LIFETIME_DAYS ? "lifetime" : pk.viewing_days ? `${pk.viewing_days} viewing days in ${pk.access_days} days` : `${pk.access_days} days`} · {pk.scope === "all" ? "all courses" : `${pkgCourses.filter((x) => x.package_id === pk.id).length} courses`} · {pk.published ? "Published" : "Draft"}</p>
              </div>
              <button className="dx-outline-btn" onClick={() => togglePackage(pk)}>{pk.published ? "Unpublish" : "Publish"}</button>
              <button className="adm-icon-btn" onClick={() => removePackage(pk)} aria-label="Delete package"><Icon name="trash" size={18} /></button>
            </div>
          ))}
        </div>
        <h3 className="adm-sub">New package</h3>
        <form onSubmit={createPackage} className="adm-form">
          <label>Title<input value={pkgTitle} onChange={(e) => setPkgTitle(e.target.value)} placeholder="Premium Bundle" required /></label>
          <label>Description<textarea value={pkgDesc} onChange={(e) => setPkgDesc(e.target.value)} rows={2} /></label>
          <div className="adm-row">
            <label>Price (₦)<input type="number" min="1" value={pkgPrice} onChange={(e) => setPkgPrice(e.target.value)} required /></label>
            <label>Access (days)<input type="number" min="1" value={pkgDays} onChange={(e) => setPkgDays(e.target.value)} disabled={pkgLifetime} /></label>
            <label>Viewing days (optional)<input type="number" min="1" value={pkgViewing} onChange={(e) => setPkgViewing(e.target.value)} placeholder="blank = unlimited" disabled={pkgLifetime} /></label>
            <label>Includes
              <select value={pkgScope} onChange={(e) => setPkgScope(e.target.value)}>
                <option value="selected">Courses I tick</option>
                <option value="all">All published courses</option>
              </select>
            </label>
          </div>
          <label className="adm-check">
            <input type="checkbox" checked={pkgLifetime} onChange={(e) => setPkgLifetime(e.target.checked)} />
            Lifetime access (never expires)
          </label>
          {pkgScope === "selected" && (
            <div className="adm-ticks">
              {courses.length === 0 && <span className="muted">Create a course first.</span>}
              {courses.map((c) => (
                <label key={c.id} className="adm-check">
                  <input type="checkbox" checked={pkgPick.includes(c.id)} onChange={(e) => setPkgPick(e.target.checked ? [...pkgPick, c.id] : pkgPick.filter((x) => x !== c.id))} />
                  {c.title}
                </label>
              ))}
            </div>
          )}
          <button className="dx-solid-btn">Create package</button>
        </form>
      </section>

      <section className="adm-card">
        <h2>Recent orders</h2>
        <p className="muted">{orders.filter((o) => o.status === "paid").length} paid · {naira(orders.filter((o) => o.status === "paid").reduce((s, o) => s + o.amount_ngn, 0))} in the latest {orders.length} orders. Updates live.</p>
        {orders.length === 0 && <p className="muted">No orders yet.</p>}
        <div className="dx-file-list">
          {orders.map((o) => (
            <div className="dx-file" key={o.id}>
              <div>
                <h3>{o.email}</h3>
                <p>{o.kind} · {naira(o.amount_ngn)} · {new Date(o.created_at).toLocaleString("en-GB")}</p>
              </div>
              <span className={o.status === "paid" ? "dx-pill ok" : o.status === "failed" ? "dx-pill off" : "dx-pill"}>{o.status}</span>
            </div>
          ))}
        </div>
      </section>

      {open && (
        <section className="adm-card">
          <h2>{open.title}</h2>

          <h3 className="adm-sub">Public course page</h3>
          <p className="muted">Shown to visitors before they pay: the free preview, what they&apos;ll learn, and the curriculum.</p>
          <form onSubmit={saveDetails} className="adm-form">
            <label>Description<textarea value={eDesc} onChange={(e) => setEDesc(e.target.value)} rows={3} /></label>
            <label>What students will learn (one per line)<textarea value={eOutcomes} onChange={(e) => setEOutcomes(e.target.value)} rows={5} placeholder={"Create cinematic AI scenes\nKeep characters consistent"} /></label>
            <div className="adm-row">
              <label>Difficulty<select value={eLevel} onChange={(e) => setELevel(e.target.value)}><option value="">Not set</option><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></label>
              <label>Tag on the course card<input value={eBadge} onChange={(e) => setEBadge(e.target.value)} maxLength={24} placeholder="Best Seller" /></label>
              <label>Free preview video{open.preview_path ? " (replace)" : ""}<input type="file" accept="video/*" onChange={(e) => setEPreview(e.target.files[0] || null)} /></label>
            </div>
            {open.preview_path && <p className="muted">A preview video is live. <button type="button" className="auth-link" onClick={removePreview}>Remove it</button></p>}
            {upload && (
              <div className="adm-upload">
                <span>{upload.label} — {Math.round(upload.pct * 100)}%</span>
                <div className="dx-progress"><div style={{ width: `${upload.pct * 100}%` }} /></div>
              </div>
            )}
            <button className="dx-solid-btn" disabled={saving}>{saving ? "Saving…" : "Save course details"}</button>
          </form>

          <h3 className="adm-sub">Watch your lessons</h3>
          {openLessons.some((l) => l.video_path) ? (
            <div className="adm-grid">
              <div className="adm-video">
                {watchUrl ? <video key={watching.id} src={watchUrl} controls playsInline preload="metadata" /> : <p className="muted">Loading video…</p>}
              </div>
              <div className="adm-lessonlist">
                {openLessons.map((l, i) => (
                  <button key={l.id} type="button" disabled={!l.video_path} className={watching?.id === l.id ? "active" : ""} onClick={() => setWatchId(l.id)}>
                    <span>{i + 1}. {l.title}</span><small>{fmtDuration(l.duration_seconds)}</small>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="muted">Upload your first lesson below and it will appear here, ready to play, as soon as the upload finishes.</p>
          )}

          <h3 className="adm-sub">Lessons</h3>
          {openLessons.length === 0 && <p className="muted">No lessons yet.</p>}
          <div className="dx-file-list">
            {openLessons.map((l, i) => {
              const t = tiersOf(l.id);
              return (
              <div className="dx-file adm-lesson" key={l.id}>
                <div className="adm-lesson-main">
                  <h3>{i + 1}. {l.title}</h3>
                  <p>{fmtDuration(l.duration_seconds)} · {l.video_path ? "video ✓" : "no video"} · {l.pdf_path ? "PDF ✓" : "no PDF"}</p>
                  <div className="adm-tiers" role="group" aria-label={`Plans that include ${l.title}`}>
                    <span>Shown in:</span>
                    <button type="button" className={t.length === 0 ? "on" : ""} onClick={() => allPlans(l)}>All plans</button>
                    {coursePlans.map((pk) => (
                      <button type="button" key={pk.id} className={t.includes(pk.id) ? "on" : ""} onClick={() => toggleTier(l, pk.id)}>{pk.title}</button>
                    ))}
                  </div>
                </div>
                <div className="adm-lesson-actions">
                  <button className="adm-icon-btn" onClick={() => move(l, -1)} disabled={i === 0} aria-label="Move up">↑</button>
                  <button className="adm-icon-btn" onClick={() => move(l, 1)} disabled={i === openLessons.length - 1} aria-label="Move down">↓</button>
                  <label className="dx-outline-btn adm-replace">{l.video_path ? "Replace video" : "Add video"}<input type="file" accept="video/*" hidden onChange={(e) => { replaceVideo(l, e.target.files[0]); e.target.value = ""; }} /></label>
                  {l.video_path && <button className="dx-outline-btn" onClick={() => removeVideoOnly(l)}>Delete video</button>}
                  <button className={l.is_preview ? "dx-solid-btn" : "dx-outline-btn"} onClick={() => togglePreview(l)}>{l.is_preview ? "Free preview ✓" : "Make free preview"}</button>
                  <button className="adm-icon-btn" onClick={() => removeLesson(l)} aria-label="Delete lesson"><Icon name="trash" size={18} /></button>
                </div>
              </div>
            );})}
          </div>

          <h3 className="adm-sub">Add a lesson</h3>
          <form onSubmit={addLesson} className="adm-form">
            <label>Lesson title<input value={lTitle} onChange={(e) => setLTitle(e.target.value)} required /></label>
            <label className="adm-check"><input type="checkbox" checked={lPreview} onChange={(e) => setLPreview(e.target.checked)} /> Free preview: anyone can watch this lesson before paying (use it for Lesson 1)</label>
            <div className="adm-tiers" role="group" aria-label="Plans that include this lesson">
              <span>Shown in:</span>
              <button type="button" className={lTiers.length === 0 ? "on" : ""} onClick={() => setLTiers([])}>All plans</button>
              {coursePlans.map((pk) => (
                <button type="button" key={pk.id} className={lTiers.includes(pk.id) ? "on" : ""} onClick={() => setLTiers((c) => c.includes(pk.id) ? c.filter((x) => x !== pk.id) : [...c, pk.id])}>{pk.title}</button>
              ))}
            </div>
            <div className="adm-row">
              <label>Video (MP4 recommended)<input type="file" accept="video/*" onChange={(e) => setLVideo(e.target.files[0] || null)} required /></label>
              <label>PDF guide (optional)<input type="file" accept="application/pdf" onChange={(e) => setLPdf(e.target.files[0] || null)} /></label>
            </div>
            {upload && (
              <div className="adm-upload">
                <span>{upload.label} — {Math.round(upload.pct * 100)}%</span>
                <div className="dx-progress"><div style={{ width: `${upload.pct * 100}%` }} /></div>
              </div>
            )}
            <button className="dx-solid-btn" disabled={!!upload}><Icon name="upload" size={16} /> {upload ? "Uploading…" : "Upload lesson"}</button>
          </form>

          <h3 className="adm-sub">Downloads for this course</h3>
          <p className="muted">Prompt sheets, guides and assets. Students can download them while their access is active.</p>
          <div className="dx-file-list">
            {openFiles.length === 0 && <p className="muted">No files yet.</p>}
            {openFiles.map((f) => (
              <div className="dx-file" key={f.id}>
                <div><h3>{f.title}</h3><p>{f.size_bytes ? `${(f.size_bytes / 1048576).toFixed(1)} MB` : ""}</p></div>
                <button className="adm-icon-btn" onClick={() => removeFile(f)} aria-label="Delete file"><Icon name="trash" size={18} /></button>
              </div>
            ))}
          </div>
          <form onSubmit={addFile} className="adm-form">
            <div className="adm-row">
              <label>File name shown to students<input value={fileTitle} onChange={(e) => setFileTitle(e.target.value)} placeholder="Prompt cheat sheet" /></label>
              <label>File (PDF, ZIP, image…)<input type="file" onChange={(e) => setFileObj(e.target.files[0] || null)} required /></label>
            </div>
            <button className="dx-solid-btn" disabled={!!upload}><Icon name="upload" size={16} /> Add file</button>
          </form>

          <h3 className="adm-sub">Launch checklist</h3>
          <ul className="adm-check-list">
            {[
              [openLessons.filter((l) => l.video_path).length > 0, `${openLessons.filter((l) => l.video_path).length} lesson video${openLessons.filter((l) => l.video_path).length === 1 ? "" : "s"} uploaded`, "Upload at least one lesson video (plans stay off sale until a course has one)"],
              [openLessons.some((l) => l.is_preview && l.video_path), "A free preview lesson is set", "Make Lesson 1 a free preview so visitors can try it"],
              [openFiles.length > 0 || openLessons.some((l) => l.pdf_path), "Downloads added", "Add at least one downloadable file (optional but recommended)"],
              [!!open.thumbnail_path || ["ai-video-discovery", "ai-movie-starter", "ai-video-mastery", "complete-ai-video-bundle"].includes(open.slug), "Thumbnail is set", "Add a thumbnail"],
              [(open.outcomes || []).length > 0, "Learning outcomes are written", "Write what students will learn"],
              [!!open.level || open.slug === "complete-ai-video-bundle", "Difficulty level is set", "Pick Beginner, Intermediate or Advanced"],
              [!!open.published, "Course is published", "Publish the course"]
            ].map(([ok, good, todo]) => (
              <li key={good} className={ok ? "ok" : "todo"}>{ok ? "✓ " + good : "○ " + todo}</li>
            ))}
          </ul>

          <h3 className="adm-sub">Give a student access</h3>
          <p className="muted">Grants {open.access_days} days from now. Use this to test, or until payments are connected.</p>
          <form onSubmit={grant} className="adm-form adm-inline">
            <input type="email" placeholder="student@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <button className="dx-solid-btn">Grant access</button>
          </form>
        </section>
      )}
    </div>
  );
}
