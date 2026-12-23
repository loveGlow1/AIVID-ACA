"use client";

import { useState } from "react";
import Icon from "@/components/Icon";
import { fmtDuration, safeName, uploadWithProgress, readVideoDuration, MAX_VIDEO_SECONDS, MAX_VIDEO_MINUTES } from "@/lib/academy";

const BUCKET = "academy-previews";
const MAX_CLIPS = 8;
export const previewUrl = (path) => (path ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${path}` : null);

/** The opening preview and the quick "What you'll make" clips of one course. Visitors see only what is added here. */
export default function ShowcaseCard({ ctx, course }) {
  const { supabase, say, reload, showcase = [] } = ctx;
  const clips = showcase.filter((s) => s.course_id === course.id).sort((a, b) => a.position - b.position);
  const [busy, setBusy] = useState(false);
  const [pct, setPct] = useState(null);

  async function guard(file) {
    if (!file) return null;
    const duration = await readVideoDuration(file);
    if (duration > MAX_VIDEO_SECONDS) { say(`That video is ${Math.round(duration / 60)} minutes long. Previews can be up to ${MAX_VIDEO_MINUTES} minutes.`, "error"); return null; }
    return duration;
  }

  async function setOpening(file) {
    if (!file || !(await guard(file))) return;
    setBusy(true); setPct(0);
    try {
      const path = `${course.id}/preview/${Date.now()}-${safeName(file.name)}`;
      await uploadWithProgress(supabase, BUCKET, path, file, setPct);
      const { error } = await supabase.from("academy_courses").update({ preview_path: path }).eq("id", course.id);
      if (error) throw error;
      if (course.preview_path) await supabase.storage.from(BUCKET).remove([course.preview_path]);
      say("Opening preview saved.");
      await reload();
    } catch (e) { say(e.message || "Could not save the preview.", "error"); }
    setBusy(false); setPct(null);
  }
  async function removeOpening() {
    if (!course.preview_path || !confirm("Remove the opening preview from this course page?")) return;
    const { error } = await supabase.from("academy_courses").update({ preview_path: null }).eq("id", course.id);
    if (error) return say(error.message, "error");
    await supabase.storage.from(BUCKET).remove([course.preview_path]);
    say("Opening preview removed.");
    reload();
  }

  async function addClips(fileList) {
    const files = [...fileList].filter((f) => f.type.startsWith("video/") || /\.(mp4|mov|m4v|webm)$/i.test(f.name)).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    const room = MAX_CLIPS - clips.length;
    if (files.length > room) say(`A course can show ${MAX_CLIPS} clips. ${room > 0 ? `The first ${room} are added.` : "Remove one first."}`, "error");
    setBusy(true);
    let pos = clips.reduce((m, c) => Math.max(m, c.position), 0);
    try {
      for (const file of files.slice(0, Math.max(room, 0))) {
        const duration = await guard(file);
        if (duration == null) continue;
        setPct(0);
        const id = crypto.randomUUID();
        const path = `${course.id}/showcase/${id}/${safeName(file.name)}`;
        await uploadWithProgress(supabase, BUCKET, path, file, setPct);
        pos += 1;
        const { error } = await supabase.from("academy_showcase").insert({ id, course_id: course.id, title: file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 80), video_path: path, duration_seconds: Math.round(duration), position: pos });
        if (error) throw error;
      }
      say("Clips added.");
      await reload();
    } catch (e) { say(e.message || "Could not add the clips.", "error"); }
    setBusy(false); setPct(null);
  }
  async function rename(c, title) {
    if (title === c.title) return;
    const { error } = await supabase.from("academy_showcase").update({ title: title.trim().slice(0, 80) }).eq("id", c.id);
    error ? say(error.message, "error") : reload();
  }
  async function move(c, dir) {
    const i = clips.findIndex((x) => x.id === c.id), j = i + dir;
    if (j < 0 || j >= clips.length) return;
    const other = clips[j];
    const a = await supabase.from("academy_showcase").update({ position: other.position }).eq("id", c.id);
    const b = await supabase.from("academy_showcase").update({ position: c.position }).eq("id", other.id);
    (a.error || b.error) ? say((a.error || b.error).message, "error") : reload();
  }
  async function remove(c) {
    if (!confirm(`Remove the clip “${c.title || "untitled"}”?`)) return;
    const { error } = await supabase.from("academy_showcase").delete().eq("id", c.id);
    if (error) return say(error.message, "error");
    await supabase.storage.from(BUCKET).remove([c.video_path]);
    say("Clip removed.");
    reload();
  }

  return (
    <section className="adm-card">
      <h2>Preview and showcase <small>shown to visitors on the course page</small></h2>

      <h3 className="adm-sub">Opening preview</h3>
      <p className="muted">A short commercial that opens the course page.{!course.preview_path && " Nothing shows until you add one."}</p>
      {course.preview_path && <video className="adm-prev" src={previewUrl(course.preview_path)} controls playsInline preload="metadata" />}
      <div className="adm-inline">
        <label className="dx-outline-btn adm-replace"><Icon name="upload" size={15} /> {course.preview_path ? "Replace preview" : "Add the opening preview"}
          <input type="file" accept="video/*" hidden disabled={busy} onChange={(e) => { setOpening(e.target.files[0]); e.target.value = ""; }} />
        </label>
        {course.preview_path && <button type="button" className="adm-act" onClick={removeOpening} disabled={busy}>Remove preview</button>}
      </div>

      <h3 className="adm-sub">What you'll make <small className="muted">quick clips, up to {MAX_CLIPS}</small></h3>
      {clips.length === 0 && <p className="muted">No clips yet. Add the quick videos that show what students will make.</p>}
      <ul className="adm-showcase">
        {clips.map((c, i) => (
          <li key={c.id}>
            <video src={previewUrl(c.video_path)} controls playsInline preload="metadata" />
            <div>
              <input defaultValue={c.title} maxLength={80} placeholder="Title shown under the clip" aria-label="Clip title" onBlur={(e) => rename(c, e.target.value)} />
              <small className="muted">{fmtDuration(c.duration_seconds)}</small>
              <span className="q-tools">
                <button type="button" className="adm-act arrow" onClick={() => move(c, -1)} disabled={i === 0} aria-label="Move earlier">↑</button>
                <button type="button" className="adm-act arrow" onClick={() => move(c, 1)} disabled={i === clips.length - 1} aria-label="Move later">↓</button>
                <button type="button" className="adm-act danger" onClick={() => remove(c)} aria-label="Remove clip"><Icon name="trash" size={15} /></button>
              </span>
            </div>
          </li>
        ))}
      </ul>
      <div className="adm-inline">
        <label className="dx-outline-btn adm-replace"><Icon name="upload" size={15} /> Add clips
          <input type="file" accept="video/*" multiple hidden disabled={busy || clips.length >= MAX_CLIPS} onChange={(e) => { addClips(e.target.files); e.target.value = ""; }} />
        </label>
      </div>
      {pct !== null && <div className="dx-progress"><div style={{ width: `${pct * 100}%` }} /></div>}
    </section>
  );
}
