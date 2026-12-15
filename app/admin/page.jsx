"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Icon from "@/components/Icon";
import { naira, fmtDuration, slugify, safeName, uploadWithProgress, readVideoDuration } from "@/lib/academy";
import "../dashboard/dashboard.css";
import "./admin.css";

export default function Admin() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [state, setState] = useState("loading"); // loading | denied | ok
  const [courses, setCourses] = useState([]);
  const [lessons, setLessons] = useState([]);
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
  const [upload, setUpload] = useState(null); // {label, pct}

  // grant access
  const [email, setEmail] = useState("");

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return router.replace("/login?next=/admin");
    const { data: admin } = await supabase.from("academy_admins").select("user_id").maybeSingle();
    if (!admin) return setState("denied");
    const [c, l] = await Promise.all([
      supabase.from("academy_courses").select("*").order("created_at", { ascending: false }),
      supabase.from("academy_lessons").select("*").order("position")
    ]);
    setCourses(c.data || []);
    setLessons(l.data || []);
    setState("ok");
  }, [supabase, router]);

  useEffect(() => { load(); }, [load]);

  const open = courses.find((c) => c.id === openId);
  const openLessons = lessons.filter((l) => l.course_id === openId);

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
        access_days: Number(days) || 31, allow_download: allowDownload, thumbnail_path, published: false
      }).select().single();
      if (error) throw error;
      setTitle(""); setDescription(""); setPrice(""); setThumb(null);
      setOpenId(data.id);
      await load();
      setMsg("Course created. Add lessons below, then publish it.");
    } catch (err) {
      setMsg(err.message);
    }
    setCreating(false);
  }

  async function addLesson(e) {
    e.preventDefault();
    setMsg("");
    if (!lTitle.trim()) return setMsg("Give the lesson a title.");
    if (!lVideo) return setMsg("Choose a video file.");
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
        duration_seconds: duration, video_path: videoPath, pdf_path: pdfPath
      });
      if (error) throw error;
      setLTitle(""); setLVideo(null); setLPdf(null);
      e.target.reset();
      setMsg("Lesson added.");
      await load();
    } catch (err) {
      setMsg(`Upload failed: ${err.message}. (Free Supabase plans limit each file to 50 MB.)`);
    }
    setUpload(null);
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

  async function grant(e) {
    e.preventDefault();
    setMsg("");
    const { data, error } = await supabase.rpc("academy_grant_access", { p_email: email.trim(), p_course: openId });
    if (error) return setMsg(error.message);
    setMsg(`Access granted to ${email.trim()} until ${new Date(data).toLocaleDateString("en-GB")}.`);
    setEmail("");
  }

  if (state === "loading") return <div className="adm"><p className="muted">Loading…</p></div>;
  if (state === "denied") {
    return (
      <div className="adm">
        <h1>Admin</h1>
        <p className="muted">Your account isn&apos;t an admin of this site.</p>
        <Link href="/dashboard" className="dx-outline-btn">Back to dashboard</Link>
      </div>
    );
  }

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

      {open && (
        <section className="adm-card">
          <h2>{open.title}</h2>

          <h3 className="adm-sub">Lessons</h3>
          {openLessons.length === 0 && <p className="muted">No lessons yet.</p>}
          <div className="dx-file-list">
            {openLessons.map((l, i) => (
              <div className="dx-file" key={l.id}>
                <div>
                  <h3>{i + 1}. {l.title}</h3>
                  <p>{fmtDuration(l.duration_seconds)} · {l.video_path ? "video ✓" : "no video"} · {l.pdf_path ? "PDF ✓" : "no PDF"}</p>
                </div>
                <button className="adm-icon-btn" onClick={() => removeLesson(l)} aria-label="Delete lesson"><Icon name="trash" size={18} /></button>
              </div>
            ))}
          </div>

          <h3 className="adm-sub">Add a lesson</h3>
          <form onSubmit={addLesson} className="adm-form">
            <label>Lesson title<input value={lTitle} onChange={(e) => setLTitle(e.target.value)} required /></label>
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
