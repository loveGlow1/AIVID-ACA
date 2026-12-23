"use client";

import React, { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import { trashCourse, restoreTrash, purgeTrash } from "@/lib/trash";
import { naira, slugify, safeName, uploadWithProgress } from "@/lib/academy";

const LEVELS = ["Beginner", "Intermediate", "Advanced"];

function Checklist({ course, lessons, files }) {
  const withVideo = lessons.filter((l) => l.video_path);
  const known = ["ai-video-discovery", "ai-movie-starter", "ai-video-mastery", "complete-ai-video-bundle"].includes(course.slug);
  const items = [
    [withVideo.length > 0, `${withVideo.length} video${withVideo.length === 1 ? "" : "s"} uploaded`, "Upload a video (a course can't be bought until it has one)"],
    [lessons.some((l) => l.is_preview && l.video_path), "Free preview is set", "Make Lesson 1 a free preview"],
    [(course.outcomes || []).length > 0, "“What you'll learn” is written", "Write what students will learn"],
    [!!course.level || course.slug === "complete-ai-video-bundle", "Level is set", "Pick Beginner, Intermediate or Advanced"],
    [!!course.thumbnail_path || known, "Thumbnail is set", "Add a thumbnail"],
    [files.length > 0 || lessons.some((l) => l.pdf_path), "Downloads added", "Add a download (recommended)"],
    [course.published, "Published", "Publish the course"]
  ];
  return <ul className="adm-check-list">{items.map(([ok, good, todo]) => <li key={good} className={ok ? "ok" : "todo"}>{ok ? "✓ " + good : "○ " + todo}</li>)}</ul>;
}

function CourseEditor({ ctx, c }) {
  const { supabase, say, reload, lessons, files } = ctx;
  const [desc, setDesc] = useState(c.description || "");
  const [outcomes, setOutcomes] = useState((c.outcomes || []).join("\n"));
  const [level, setLevel] = useState(c.level || "");
  const [badge, setBadge] = useState(c.badge || "");
  const [price, setPrice] = useState(String(c.price_ngn ?? ""));
  const [thumb, setThumb] = useState(null);
  const [saving, setSaving] = useState(false);
  const [pct, setPct] = useState(null);
  useEffect(() => { setDesc(c.description || ""); setOutcomes((c.outcomes || []).join("\n")); setLevel(c.level || ""); setBadge(c.badge || ""); setPrice(String(c.price_ngn ?? "")); }, [c.id]); // eslint-disable-line

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    try {
      let thumbnail_path = c.thumbnail_path || null;
      if (thumb) {
        thumbnail_path = `${c.slug}/${Date.now()}-${safeName(thumb.name)}`;
        setPct(0);
        await uploadWithProgress(supabase, "academy-thumbs", thumbnail_path, thumb, setPct);
        if (c.thumbnail_path) await supabase.storage.from("academy-thumbs").remove([c.thumbnail_path]);
      }
      const { error } = await supabase.from("academy_courses").update({
        description: desc.trim(),
        outcomes: outcomes.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 12),
        level: level || null, badge: badge.trim() || null, thumbnail_path,
        price_ngn: Math.max(0, parseInt(price, 10) || 0)
      }).eq("id", c.id);
      if (error) throw error;
      setThumb(null);
      say("Course saved.");
      await reload();
    } catch (err) { say(err.message, "error"); }
    setSaving(false); setPct(null);
  }

  return (
    <div className="adm-editor">
      <form onSubmit={save} className="adm-form">
        <label>Description<textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={3} /></label>
        <label>What students will learn (one per line)<textarea value={outcomes} onChange={(e) => setOutcomes(e.target.value)} rows={5} placeholder={"Create cinematic AI scenes\nKeep characters consistent"} /></label>
        <div className="adm-row">
          <label>Level<select value={level} onChange={(e) => setLevel(e.target.value)}><option value="">Not set</option>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select></label>
          <label>Renewal price (₦)<input type="number" min="0" value={price} onChange={(e) => setPrice(e.target.value)} /></label>
          <label>Tag on the card<input value={badge} onChange={(e) => setBadge(e.target.value)} maxLength={24} placeholder="Best Seller" /></label>
          <label>Thumbnail{c.thumbnail_path ? " (replace)" : ""}<input type="file" accept="image/*" onChange={(e) => setThumb(e.target.files[0] || null)} /></label>
        </div>
        {pct !== null && <div className="dx-progress"><div style={{ width: `${pct * 100}%` }} /></div>}
        <button className="dx-solid-btn" disabled={saving}>{saving ? "Saving…" : "Save changes"}</button>
      </form>
      <h4 className="adm-sub">Ready to sell?</h4>
      <Checklist course={c} lessons={lessons.filter((l) => l.course_id === c.id)} files={files.filter((f) => f.course_id === c.id)} />
    </div>
  );
}

export default function CoursesTab({ ctx }) {
  const { supabase, say, reload, courses, lessons, packages = [], pkgCourses = [], trash = [] } = ctx;
  // the price people actually pay: the cheapest published plan that includes the course (always current)
  const planFor = (c) => packages.filter((p) => p.published && (p.scope === "all" || pkgCourses.some((x) => x.package_id === p.id && x.course_id === c.id))).sort((a, b) => a.price_ngn - b.price_ngn)[0];
  const [openId, setOpenId] = useState(null);
  const [creating, setCreating] = useState(false);
  const [justDeleted, setJustDeleted] = useState(null); // {id (in the trash), title}: shows an Undo bar
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [busy, setBusy] = useState(false);

  async function create(e) {
    e.preventDefault();
    const p = parseInt(price, 10);
    if (!title.trim() || Number.isNaN(p) || p < 0) return say("Enter a title and a price in naira.", "error");
    setBusy(true);
    const { data, error } = await supabase.from("academy_courses").insert({
      slug: `${slugify(title)}-${Math.random().toString(36).slice(2, 6)}`, title: title.trim(), description: "", price_ngn: p, access_days: 31, published: false
    }).select().single();
    setBusy(false);
    if (error) return say(error.message, "error");
    setTitle(""); setPrice(""); setCreating(false); setOpenId(data.id);
    say("Course created. Add its videos in the Videos tab, fill in the details here, then publish it.");
    reload();
  }

  async function publish(c) {
    const { error } = await supabase.from("academy_courses").update({ published: !c.published }).eq("id", c.id);
    error ? say(error.message, "error") : say(c.published ? "Course hidden from students." : "Course is live.");
    reload();
  }

  async function remove(c) {
    if (!confirm(`Delete “${c.title}”, with its lessons and purchases? You can bring it back from “Recently deleted” at the bottom of this page.`)) return;
    let trashId;
    try { trashId = await trashCourse(supabase, c); } catch (e) { return say(e.message, "error"); }
    // the videos and PDFs are kept in storage on purpose, so the course can be restored whole
    const { error } = await supabase.from("academy_courses").delete().eq("id", c.id);
    if (error) say(error.message, "error");
    else { say("Course deleted. You can undo it right here, or later under “Recently deleted”."); setJustDeleted({ id: trashId, title: c.title }); }
    if (openId === c.id) setOpenId(null);
    reload();
  }

  async function undoDelete() {
    const d = justDeleted;
    if (!d) return;
    try { const name = await restoreTrash(supabase, d.id); say(`“${name}” is back.`); setJustDeleted(null); }
    catch (e) { say(e.message, "error"); }
    reload();
  }

  async function restore(item) {
    try { const name = await restoreTrash(supabase, item.id); say(`“${name}” is back.`); }
    catch (e) { say(e.message, "error"); }
    reload();
  }

  async function purge(item) {
    if (!confirm(`Delete “${item.title}” for good, with its video files? This can't be undone.`)) return;
    try { await purgeTrash(supabase, item.id); say("Deleted for good."); } catch (e) { say(e.message, "error"); }
    reload();
  }

  return (
    <>
      <section className="adm-card">
        {justDeleted && (
          <div className="adm-undo" role="status">
            <span>“{justDeleted.title}” was deleted.</span>
            <button type="button" className="dx-solid-btn" onClick={undoDelete}>Undo</button>
            <button type="button" className="adm-act" onClick={() => setJustDeleted(null)} aria-label="Dismiss">×</button>
          </div>
        )}
        <div className="adm-card-head">
          <h2>Courses</h2>
          <button type="button" className="dx-solid-btn" onClick={() => setCreating((v) => !v)}><Icon name="plus" size={15} /> New course</button>
        </div>
        {creating && (
          <form onSubmit={create} className="adm-form adm-new">
            <div className="adm-row">
              <label>Course name<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="AI Movie Creation" required autoFocus /></label>
              <label>Price (₦)<input type="number" min="0" value={price} onChange={(e) => setPrice(e.target.value)} required /></label>
            </div>
            <button className="dx-solid-btn" disabled={busy}>{busy ? "Creating…" : "Create course"}</button>
          </form>
        )}
        {courses.length === 0 && <p className="muted">No courses yet.</p>}
        <ul className="adm-rows">
          {courses.map((c) => {
            const ls = lessons.filter((l) => l.course_id === c.id);
            const vids = ls.filter((l) => l.video_path).length;
            return (
              <li key={c.id} className={openId === c.id ? "open" : ""}>
                <div className="adm-row-main">
                  <div>
                    <h3>{c.title} {c.level && <span className="adm-b">{c.level}</span>}</h3>
                    <p>{planFor(c) ? <>{naira(planFor(c).price_ngn)} <small className="adm-via">via {planFor(c).title}</small></> : naira(c.price_ngn)} · {ls.length} lesson{ls.length === 1 ? "" : "s"} · <span className={vids ? "ok" : "warnt"}>{vids} with video</span></p>
                  </div>
                  <span className={c.published ? "adm-b ok" : "adm-b"}>{c.published ? "Published" : "Draft"}</span>
                  <button type="button" className="adm-act" onClick={() => publish(c)}>{c.published ? "Unpublish" : "Publish"}</button>
                  <button type="button" className="adm-act" onClick={() => setOpenId(openId === c.id ? null : c.id)}>{openId === c.id ? "Close" : "Edit details"}</button>
                  <button type="button" className="adm-act danger" onClick={() => remove(c)} aria-label="Delete course"><Icon name="trash" size={15} /></button>
                </div>
                {openId === c.id && <CourseEditor ctx={ctx} c={c} />}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="adm-card">
        <h2>Recently deleted <small>courses, lessons and videos you removed</small></h2>
        {trash.length === 0 ? <p className="muted">Nothing here. When you delete a course, a lesson or a video, it waits here until you restore it or delete it for good.</p> : (
          <ul className="adm-trash">
            {trash.map((it) => (
              <li key={it.id}>
                <Icon name="trash" size={18} />
                <span className="adm-trash-text">{it.title}<small>{it.kind === "course" ? "Course" : it.kind === "lesson" ? "Lesson" : "Video"} · {it.summary ? `${it.summary} · ` : ""}deleted {new Date(it.deleted_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</small></span>
                <div className="adm-trash-btns">
                  <button type="button" className="dx-solid-btn" onClick={() => restore(it)}>Restore</button>
                  <button type="button" className="dx-outline-btn" onClick={() => purge(it)}>Delete for good</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
