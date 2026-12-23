"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Icon from "@/components/Icon";
import { trashLesson, trashVideo } from "@/lib/trash";
import ShowcaseCard from "@/components/admin/ShowcaseCard";
import { fmtDuration, fmtTotal, safeName, uploadWithProgress, readVideoDuration, readVideoInfo, webPlaybackWarning, MAX_VIDEO_MINUTES, MAX_VIDEO_SECONDS, groupByModule } from "@/lib/academy";

const MB = 1048576;
const MAX_QUEUE = 5; // videos that can wait in the upload queue at once
const prettyTitle = (name) => name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim().replace(/^\w/, (c) => c.toUpperCase());
// "1.2_image_prompt.mp4" and "1.2 Write a strong image prompt" both start with 1.2: that is how an upload finds its empty lesson room
const leadNum = (s) => (String(s || "").match(/^\s*(\d+(?:\.\d+)*)(?![\d])/) || [])[1] || null;
/**
 * Where each queued video goes, matched by the lesson number at the start of its file name (or title):
 *  - fill:    an empty lesson with that number gets the video
 *  - replace: a lesson with that number already has a video, so this is a new version of it
 *  - new:     no lesson has that number, so a new lesson is made at the end
 * A video never moves a lesson: its position stays exactly where it was.
 */
function assignRooms(queue, lessons) {
  const empty = lessons.filter((l) => !l.video_path), full = lessons.filter((l) => l.video_path);
  const out = {};
  // a video dropped on a specific slot goes to exactly that lesson, whatever its file name says
  queue.forEach((q) => {
    if (!q.slotId) return;
    const r = lessons.find((l) => l.id === q.slotId);
    if (!r) return;
    const pool = r.video_path ? full : empty;
    if (pool.includes(r)) pool.splice(pool.indexOf(r), 1);
    out[q.key] = { room: r, mode: r.video_path ? "replace" : "fill" };
  });
  queue.forEach((q) => {
    if (out[q.key]) return;
    const num = leadNum(q.file.name) || leadNum(q.title);
    let room = num ? empty.find((r) => leadNum(r.title) === num) : null, mode = "fill";
    if (!room && num && !q.asNew) { room = full.find((r) => leadNum(r.title) === num) || null; mode = "replace"; }
    if (room) (mode === "fill" ? empty : full).splice((mode === "fill" ? empty : full).indexOf(room), 1);
    out[q.key] = room ? { room, mode } : null;
  });
  return out;
}
const size = (b) => (b >= MB ? `${(b / MB).toFixed(0)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/** Watch a lesson exactly as a student's player would load it. */
function PlayerModal({ supabase, lesson, onClose }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    let off = false;
    supabase.storage.from("academy-videos").createSignedUrl(lesson.video_path, 3600).then(({ data }) => { if (!off && data) setUrl(data.signedUrl); });
    const key = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", key);
    document.body.style.overflow = "hidden";
    return () => { off = true; document.removeEventListener("keydown", key); document.body.style.overflow = ""; };
  }, [supabase, lesson.video_path, onClose]);
  return (
    <div className="adm-modal-back" onClick={onClose} role="presentation">
      <div className="adm-modal" role="dialog" aria-modal="true" aria-label={lesson.title} onClick={(e) => e.stopPropagation()}>
        <button className="qb-x" onClick={onClose} aria-label="Close">×</button>
        <div className="adm-modal-video">{url ? <video src={url} controls autoPlay playsInline /> : <p className="muted">Loading video…</p>}</div>
        <h3>{lesson.title}</h3>
      </div>
    </div>
  );
}

function LessonRow({ l, i, total, plans, tierIds, busy, ops, pdfStats, modules, modulesReady, hasCaptions }) {
  const [title, setTitle] = useState(l.title);
  const [showPlans, setShowPlans] = useState(false);
  useEffect(() => setTitle(l.title), [l.title]);
  const limited = tierIds.length > 0;
  const planNames = plans.filter((p) => tierIds.includes(p.id)).map((p) => p.title);
  return (
    <li className={`adm-lesson ${l.video_path ? "" : "novid"}`}>
      <div className="adm-lesson-numwrap" title="Type a number and press Enter to move this episode there">
        <input
          className="adm-lesson-num"
          type="number" min={1} max={total}
          key={`${l.id}-${i}`}
          defaultValue={i + 1}
          aria-label={`Episode number for ${l.title}`}
          onBlur={(e) => { const n = parseInt(e.target.value, 10); if (n && n !== i + 1) ops.setNumber(l, n); else e.target.value = i + 1; }}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        />
        <small>Ep</small>
      </div>
      <div className="adm-lesson-body">
        <div className="adm-lesson-top">
          <input
            className="adm-title-input"
            value={title}
            aria-label={`Lesson ${i + 1} title`}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => title.trim() && title.trim() !== l.title && ops.rename(l, title.trim())}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          />
        </div>
        <div className="adm-badges">
          <span className={l.video_path ? "adm-b ok" : "adm-b warn"}>{l.video_path ? `Video · ${fmtDuration(l.duration_seconds)}` : "No video yet"}</span>
          <button type="button" className={l.is_preview ? "adm-b on" : "adm-b"} onClick={() => ops.togglePreview(l)} title="Anyone can watch a free preview lesson before paying">
            {l.is_preview ? "Free preview ✓" : "Make free preview"}
          </button>
          <button type="button" className="adm-b" onClick={() => setShowPlans((v) => !v)} aria-expanded={showPlans}>
            {limited ? `Only in: ${planNames.join(", ") || "selected plans"}` : "In all plans"} ▾
          </button>
          {hasCaptions
            ? <><span className="adm-b ok">Captions ✓</span><button type="button" className="adm-b" onClick={() => ops.removeCaptions(l)}>Remove captions</button></>
            : <label className="adm-b adm-file" title="Upload the .vtt caption file. The transcript is made from it automatically.">+ Captions (.vtt)<input type="file" accept=".vtt,text/vtt" hidden onChange={(e) => { ops.addCaptions(l, e.target.files[0]); e.target.value = ""; }} /></label>}
          {l.pdf_path
            ? <span className="adm-b ok">PDF guide ✓{pdfStats ? ` · ${pdfStats.students} student${pdfStats.students === 1 ? "" : "s"} · ${pdfStats.total} download${pdfStats.total === 1 ? "" : "s"}` : ""} <button type="button" className="adm-link" onClick={() => ops.removePdf(l)}>remove</button></span>
            : <label className="adm-b adm-file">+ PDF guide<input type="file" accept="application/pdf" hidden onChange={(e) => { ops.addPdf(l, e.target.files[0]); e.target.value = ""; }} /></label>}
        </div>
        {modulesReady && (
          <details style={{ marginTop: 8 }}>
            <summary style={{ cursor: "pointer", color: "var(--muted)", fontSize: 13 }}>
              Module, goal and description{l.module_id || l.goal || l.description ? " ✓" : ""}
            </summary>
            <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
              <label style={{ display: "grid", gap: 4, fontSize: 13 }}>Module
                <select value={l.module_id || ""} onChange={(e) => ops.saveDetail(l, { module_id: e.target.value || null }, "Module saved.")}>
                  <option value="">No module</option>
                  {modules.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
                </select>
              </label>
              <label style={{ display: "grid", gap: 4, fontSize: 13 }}>Goal: one sentence, shown to everyone who can see the course outline
                <input key={`g-${l.id}-${l.goal}`} maxLength={200} defaultValue={l.goal || ""} placeholder="In this video, you will…"
                  onBlur={(e) => e.target.value.trim() !== (l.goal || "") && ops.saveDetail(l, { goal: e.target.value.trim() }, "Goal saved.")} />
              </label>
              <label style={{ display: "grid", gap: 4, fontSize: 13 }}>Description: shown to signed-in students under the video. Do not put paid-only content here
                <textarea key={`d-${l.id}-${l.description}`} rows={3} maxLength={1200} defaultValue={l.description || ""}
                  onBlur={(e) => e.target.value.trim() !== (l.description || "") && ops.saveDetail(l, { description: e.target.value.trim() }, "Description saved.")} />
              </label>
            </div>
          </details>
        )}
        {showPlans && (
          <div className="adm-tiers" role="group" aria-label="Plans that include this lesson">
            <span>Shown in:</span>
            <button type="button" className={!limited ? "on" : ""} onClick={() => ops.allPlans(l)}>All plans</button>
            {plans.map((p) => <button type="button" key={p.id} className={tierIds.includes(p.id) ? "on" : ""} onClick={() => ops.toggleTier(l, p.id)}>{p.title}</button>)}
          </div>
        )}
      </div>
      <div className="adm-lesson-actions">
        {l.video_path && <button type="button" className="adm-act play" onClick={() => ops.play(l)}><Icon name="play" size={14} fill /> Play</button>}
        <label className="adm-act" aria-disabled={busy}>
          <Icon name="upload" size={14} /> {l.video_path ? "Replace" : `Add video to lesson ${l.position}`}
          <input type="file" accept="video/*" hidden disabled={busy} onChange={(e) => { ops.replaceVideo(l, e.target.files[0]); e.target.value = ""; }} />
        </label>
        {l.video_path && <button type="button" className="adm-act" onClick={() => ops.removeVideo(l)}>Delete video</button>}
        <button type="button" className="adm-act arrow" onClick={() => ops.move(l, -1)} disabled={i === 0} aria-label="Move up">↑</button>
        <button type="button" className="adm-act arrow" onClick={() => ops.move(l, 1)} disabled={i === total - 1} aria-label="Move down">↓</button>
        <button type="button" className="adm-act danger" onClick={() => ops.removeLesson(l)} aria-label="Delete lesson"><Icon name="trash" size={15} /></button>
      </div>
    </li>
  );
}

export default function VideosTab({ ctx }) {
  const { supabase, courses, lessons, files, tiers, packages, pkgCourses, reload, say, downloads = [], modules: allModules = [], modulesReady = false, contentIds = [] } = ctx;
  const [courseId, setCourseId] = useState(null);
  const [queue, setQueue] = useState([]); // {key, file, title, status, pct, error}
  const [firstPreview, setFirstPreview] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false); // replacing / pdf upload in progress
  const [replacePct, setReplacePct] = useState(null);
  const [playing, setPlaying] = useState(null);
  const [fileTitle, setFileTitle] = useState("");
  const running = useRef(false);

  useEffect(() => { if (!courseId && courses.length) setCourseId(courses[0].id); }, [courses, courseId]);
  const course = courses.find((c) => c.id === courseId);
  const modules = useMemo(() => allModules.filter((m) => m.course_id === courseId).sort((a, b) => a.position - b.position), [allModules, courseId]);
  // lessons in the order students see them: lessons with no module first, then each module in turn (just by position when there are no modules)
  const cl = useMemo(() => {
    const byPos = lessons.filter((l) => l.course_id === courseId).sort((a, b) => (a.position - b.position) || String(a.created_at).localeCompare(String(b.created_at)));
    return groupByModule(modules, byPos).flatMap((g) => g.lessons.map((x) => x.lesson));
  }, [lessons, courseId, modules]);
  const cFiles = files.filter((f) => f.course_id === courseId);
  const plans = packages.filter((p) => p.scope === "all" || pkgCourses.some((x) => x.package_id === p.id && x.course_id === courseId));
  const tiersOf = (id) => tiers.filter((t) => t.lesson_id === id).map((t) => t.package_id);
  // downloads are tracked per file (by its own id, not its name)
  const dlStats = (kind, id) => {
    const rows = downloads.filter((d) => d.item_kind === kind && d.item_id === id);
    return { total: rows.length, students: new Set(rows.map((r) => r.email)).size };
  };
  const withVideo = cl.filter((l) => l.video_path);
  const totalSecs = cl.reduce((s, l) => s + (l.duration_seconds || 0), 0);
  const hasPreview = cl.some((l) => l.is_preview && l.video_path);
  // if numbering ever has gaps or repeats (for example after a lesson was removed), tidy it back to 1, 2, 3… on its own
  const tidying = useRef(false);
  useEffect(() => {
    if (!courseId || tidying.current || running.current || cl.length === 0) return;
    if (cl.every((l, i) => l.position === i + 1)) return;
    tidying.current = true;
    saveOrder(cl).finally(() => { tidying.current = false; });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cl, courseId]);
  useEffect(() => { setFirstPreview(!hasPreview); setQueue([]); }, [courseId]); // eslint-disable-line

  const fail = (e) => say(e.message || String(e), "error");
  const failUpload = (e) => say(e.message || String(e), "error");

  // ---------- adding videos (one or many at once) ----------
  function addToQueue(fileList, slotId = null) {
    const vids = [...fileList].filter((f) => f.type.startsWith("video/") || /\.(mp4|mov|m4v|webm|mkv)$/i.test(f.name));
    if (vids.length < fileList.length) say("Some files were skipped because they aren't videos.", "error");
    // files picked together are put in tutorial order by their names (ep1, ep2, ep10…), and you can still reorder them
    vids.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" }));
    const room = MAX_QUEUE - queue.length;
    if (vids.length > room) say(`The queue holds ${MAX_QUEUE} videos at a time. ${room > 0 ? `The first ${room} were added; ` : ""}upload these, then add the rest.`, "error");
    const added = vids.slice(0, Math.max(room, 0)).map((file) => ({ key: crypto.randomUUID(), file, slotId, title: prettyTitle(file.name), status: "ready", pct: 0, info: null }));
    setQueue((q) => [...q, ...added]);
    // the system reads each video's length and size by itself, before anything is uploaded
    added.forEach(async (it) => {
      const info = await readVideoInfo(it.file);
      if (info.duration > MAX_VIDEO_SECONDS) patchQ(it.key, { info, status: "invalid", error: `This video is ${Math.round(info.duration / 60)} minutes long. Videos can be up to ${MAX_VIDEO_MINUTES} minutes. Split it into two lessons` });
      else patchQ(it.key, { info, warn: await webPlaybackWarning(it.file, info.duration) });
    });
  }
  const moveQ = (key, dir) => setQueue((q) => {
    const i = q.findIndex((x) => x.key === key), j = i + dir;
    if (i < 0 || j < 0 || j >= q.length) return q;
    const n = [...q]; [n[i], n[j]] = [n[j], n[i]]; return n;
  });
  const patchQ = (key, p) => setQueue((q) => q.map((x) => (x.key === key ? { ...x, ...p } : x)));

  async function uploadAll() {
    if (running.current) return;
    running.current = true;
    let pos = cl.reduce((m, l) => Math.max(m, l.position || 0), 0);
    let makePreview = firstPreview && !hasPreview;
    let done = 0;
    const rooms = assignRooms(queue, cl); // videos whose number matches an empty lesson go into that lesson
    for (const item of queue.filter((x) => x.status === "ready" || x.status === "error")) {
      patchQ(item.key, { status: "uploading", pct: 0, error: null });
      try {
        const target = rooms[item.key], room = target?.room || null;
        const id = room ? room.id : crypto.randomUUID();
        const duration = item.info?.duration ?? await readVideoDuration(item.file);
        if (duration > MAX_VIDEO_SECONDS) throw new Error(`This video is ${Math.round(duration / 60)} minutes long. Videos can be up to ${MAX_VIDEO_MINUTES} minutes. Split it into two lessons`);
        const path = `${courseId}/${id}/${room && target.mode === "replace" ? `${Date.now()}-` : ""}${safeName(item.file.name)}`;
        await uploadWithProgress(supabase, "academy-videos", path, item.file, (pct) => patchQ(item.key, { pct }));
        if (room) {
          // a new version of a lesson that already has a video: keep a copy of the old one in Recently deleted first (its file stays in storage)
          if (target.mode === "replace") await trashVideo(supabase, room);
          const { error } = await supabase.from("academy_lessons").update({ video_path: path, duration_seconds: duration }).eq("id", room.id);
          if (error) throw error;
        } else {
          pos += 1;
          const { error } = await supabase.from("academy_lessons").insert({
            id, course_id: courseId, position: pos, title: item.title.trim() || prettyTitle(item.file.name),
            duration_seconds: duration, video_path: path, is_preview: makePreview
          });
          if (error) throw error;
          makePreview = false;
        }
        patchQ(item.key, { status: "done", pct: 1 });
        done += 1;
        await reload();
      } catch (e) {
        patchQ(item.key, { status: "error", error: e.message || "Upload failed" });
      }
    }
    running.current = false;
    if (done) say(`${done} video${done === 1 ? "" : "s"} uploaded.`);
    setTimeout(() => setQueue((q) => q.filter((x) => x.status !== "done")), 2500);
  }

  // keep episode numbers exactly 1, 2, 3… with no gaps or repeats
  async function saveOrder(ordered) {
    const changes = ordered.map((l, i) => ({ l, pos: i + 1 })).filter((x) => x.l.position !== x.pos);
    const results = await Promise.all(changes.map((x) => supabase.from("academy_lessons").update({ position: x.pos }).eq("id", x.l.id)));
    const bad = results.find((r) => r.error);
    if (bad) fail(bad.error);
    await reload();
    return !bad;
  }
  const byPosition = (list) => [...list].sort((a, b) => (a.position - b.position) || String(a.created_at).localeCompare(String(b.created_at)));

  // ---------- one lesson ----------
  const modOps = {
    async add(title) {
      const clean = title.trim();
      if (!clean) return say("Give the module a name first.", "error");
      const pos = modules.reduce((m, x) => Math.max(m, x.position || 0), 0) + 1;
      const { error } = await supabase.from("academy_modules").insert({ course_id: courseId, position: pos, title: clean });
      error ? fail(error) : say("Module added.");
      reload();
    },
    async update(m, patch, msg) {
      const { error } = await supabase.from("academy_modules").update(patch).eq("id", m.id);
      error ? fail(error) : say(msg);
      reload();
    },
    async move(m, dir) {
      const i = modules.findIndex((x) => x.id === m.id), o = modules[i + dir];
      if (!o) return;
      const list = [...modules]; [list[i], list[i + dir]] = [list[i + dir], list[i]];
      const res = await Promise.all(list.map((x, k) => supabase.from("academy_modules").update({ position: k + 1 }).eq("id", x.id)));
      const bad = res.find((r) => r.error);
      bad ? fail(bad.error) : say("Module order saved.");
      reload();
    },
    async remove(m) {
      const n = cl.filter((l) => l.module_id === m.id).length;
      if (!confirm(`Delete the module “${m.title}”? ${n ? `Its ${n} lesson${n === 1 ? "" : "s"} will stay in the course, with no module.` : ""}`)) return;
      const { error } = await supabase.from("academy_modules").delete().eq("id", m.id);
      error ? fail(error) : say("Module deleted. Its lessons are still in the course.");
      reload();
    }
  };
  const ops = {
    async addCaptions(l, file) {
      if (!file) return;
      const text = (await file.text()).replace(/^\uFEFF/, "");
      if (!text.trimStart().startsWith("WEBVTT")) return say("That file is not a WebVTT caption file. It must start with the word WEBVTT. Use the .vtt file, not the .srt.", "error");
      if (text.length > 200000) return say("That caption file is too large.", "error");
      const { error } = await supabase.from("academy_lesson_content").upsert({ lesson_id: l.id, captions_vtt: text, updated_at: new Date().toISOString() }, { onConflict: "lesson_id" });
      error ? fail(error) : say(`Captions saved for “${l.title}”. The transcript is made from them.`);
      reload();
    },
    async removeCaptions(l) {
      if (!confirm(`Remove the captions and transcript for “${l.title}”?`)) return;
      const { error } = await supabase.from("academy_lesson_content").delete().eq("lesson_id", l.id);
      error ? fail(error) : say("Captions removed.");
      reload();
    },
    async saveDetail(l, patch, msg) {
      const { error } = await supabase.from("academy_lessons").update(patch).eq("id", l.id);
      error ? fail(error) : say(msg);
      reload();
    },
    async setNumber(l, n) {
      const list = byPosition(cl).filter((x) => x.id !== l.id);
      const at = Math.min(Math.max(n, 1), list.length + 1) - 1;
      list.splice(at, 0, l);
      if (await saveOrder(list)) say(`“${l.title}” is now episode ${at + 1}. The others were renumbered.`);
    },
    async sortByTitle() {
      const list = [...cl].sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: "base" }));
      if (await saveOrder(list)) say("Episodes ordered by title (Ep 1, Ep 2, Ep 10…) and renumbered 1, 2, 3.");
    },
    async tidy() { if (await saveOrder(byPosition(cl))) say("Numbering tidied: 1, 2, 3…"); },
    play: (l) => setPlaying(l),
    async rename(l, title) {
      const { error } = await supabase.from("academy_lessons").update({ title }).eq("id", l.id);
      error ? fail(error) : say("Title saved.");
      reload();
    },
    async togglePreview(l) {
      const { error } = await supabase.from("academy_lessons").update({ is_preview: !l.is_preview }).eq("id", l.id);
      error ? fail(error) : say(l.is_preview ? "No longer a free preview." : "Now a free preview. Anyone can watch it.");
      reload();
    },
    async toggleTier(l, pid) {
      const has = tiersOf(l.id).includes(pid);
      const { error } = has
        ? await supabase.from("academy_lesson_packages").delete().eq("lesson_id", l.id).eq("package_id", pid)
        : await supabase.from("academy_lesson_packages").insert({ lesson_id: l.id, package_id: pid });
      if (error) fail(error);
      reload();
    },
    async allPlans(l) {
      const { error } = await supabase.from("academy_lesson_packages").delete().eq("lesson_id", l.id);
      error ? fail(error) : say(`“${l.title}” is now in every plan.`);
      reload();
    },
    async move(l, dir) {
      const i = cl.findIndex((x) => x.id === l.id);
      const o = cl[i + dir];
      if (!o) return;
      // positions are swapped through a spare value so two lessons never share one
      const [a, b] = await Promise.all([
        supabase.from("academy_lessons").update({ position: o.position }).eq("id", l.id),
        supabase.from("academy_lessons").update({ position: l.position }).eq("id", o.id)
      ]);
      if (a.error || b.error) fail(a.error || b.error);
      reload();
    },
    async replaceVideo(l, file) {
      if (!file) return;
      if (file.size > 50 * MB && !confirm(`This video is ${size(file.size)}. The Free Supabase plan only accepts files up to 50 MB. Try anyway?`)) return;
      setBusy(true); setReplacePct(0);
      try {
        const duration = await readVideoDuration(file);
        if (duration > MAX_VIDEO_SECONDS) throw new Error(`This video is ${Math.round(duration / 60)} minutes long. Videos can be up to ${MAX_VIDEO_MINUTES} minutes. Split it into two lessons`);
        const warn = await webPlaybackWarning(file, duration);
        if (warn && !confirm(`${warn}.\n\nUpload it anyway?`)) { setBusy(false); setReplacePct(null); return; }
        const path = `${l.course_id}/${l.id}/${Date.now()}-${safeName(file.name)}`;
        await uploadWithProgress(supabase, "academy-videos", path, file, setReplacePct);
        const { error } = await supabase.from("academy_lessons").update({ video_path: path, duration_seconds: duration }).eq("id", l.id);
        if (error) throw error;
        if (l.video_path) await supabase.storage.from("academy-videos").remove([l.video_path]);
        say(`Video ${l.video_path ? "replaced" : "added"} for “${l.title}”.`);
        await reload();
      } catch (e) { failUpload(e); }
      setBusy(false); setReplacePct(null);
    },
    async removeVideo(l) {
      if (!confirm(`Delete the video from “${l.title}”? The lesson stays so you can add a new video. You can bring the video back from “Recently deleted” in the Courses tab.`)) return;
      try { await trashVideo(supabase, l); } catch (e) { return fail(e); }
      const { error } = await supabase.from("academy_lessons").update({ video_path: null, duration_seconds: 0 }).eq("id", l.id);
      error ? fail(error) : say("Video removed. You can restore it under “Recently deleted” in the Courses tab.");
      reload();
    },
    async removeLesson(l) {
      if (!confirm(`Delete the lesson “${l.title}”? You can bring it back, with its video, from “Recently deleted” in the Courses tab.`)) return;
      try { await trashLesson(supabase, l, course?.title); } catch (e) { return fail(e); }
      // the video and PDF files stay in storage, so the lesson can be restored whole
      const { error } = await supabase.from("academy_lessons").delete().eq("id", l.id);
      if (error) fail(error); else { say("Lesson deleted. Restore it under “Recently deleted” in the Courses tab. Episodes renumbered."); await saveOrder(byPosition(cl.filter((x) => x.id !== l.id))); return; }
      reload();
    },
    async addPdf(l, file) {
      if (!file) return;
      setBusy(true);
      try {
        const path = `${l.course_id}/${l.id}/${Date.now()}-${safeName(file.name)}`;
        await uploadWithProgress(supabase, "academy-files", path, file);
        const { error } = await supabase.from("academy_lessons").update({ pdf_path: path }).eq("id", l.id);
        if (error) throw error;
        say("PDF guide attached.");
        await reload();
      } catch (e) { failUpload(e); }
      setBusy(false);
    },
    async removePdf(l) {
      await supabase.storage.from("academy-files").remove([l.pdf_path]);
      const { error } = await supabase.from("academy_lessons").update({ pdf_path: null }).eq("id", l.id);
      error ? fail(error) : say("PDF guide removed.");
      reload();
    }
  };

  // ---------- course downloads ----------
  async function addDownload(file) {
    if (!file) return;
    const name = (fileTitle.trim() || file.name.replace(/\.[^.]+$/, "")).toLowerCase();
    if (cFiles.some((f) => f.title.trim().toLowerCase() === name)) return say(`This course already has a download called “${fileTitle.trim() || file.name}”. Rename it, or delete the old one first, so students don't get duplicates.`, "error");
    setBusy(true);
    try {
      const id = crypto.randomUUID();
      const path = `${courseId}/files/${id}/${safeName(file.name)}`;
      await uploadWithProgress(supabase, "academy-files", path, file);
      const { error } = await supabase.from("academy_course_files").insert({
        id, course_id: courseId, title: fileTitle.trim() || file.name.replace(/\.[^.]+$/, ""), file_path: path, size_bytes: file.size, position: cFiles.length + 1
      });
      if (error) throw error;
      setFileTitle(""); say("Download added.");
      await reload();
    } catch (e) { failUpload(e); }
    setBusy(false);
  }
  async function removeDownload(f) {
    if (!confirm(`Delete “${f.title}”?`)) return;
    await supabase.storage.from("academy-files").remove([f.file_path]);
    const { error } = await supabase.from("academy_course_files").delete().eq("id", f.id);
    error ? fail(error) : say("Download deleted.");
    reload();
  }

  if (courses.length === 0) return <section className="adm-card"><p className="muted">No courses yet. Create one in the <b>Courses</b> tab, then come back to add videos.</p></section>;

  const roomOf = assignRooms(queue, cl);
  // new lessons are numbered after the last lesson, one for each queued video that does not go into an existing slot
  const lastPos = cl.reduce((m, l) => Math.max(m, l.position || 0), 0);
  const newNo = {}; let newCount = 0;
  queue.forEach((q) => { if (!roomOf[q.key]) { newCount += 1; newNo[q.key] = lastPos + newCount; } });
  const queued = queue.filter((x) => x.status === "ready" || x.status === "error").length;
  const uploading = queue.some((x) => x.status === "uploading");

  return (
    <>
      <section className="adm-pick" aria-label="Choose a course">
        {courses.map((c) => {
          const n = lessons.filter((l) => l.course_id === c.id && l.video_path).length;
          return (
            <button key={c.id} type="button" className={c.id === courseId ? "active" : ""} onClick={() => setCourseId(c.id)}>
              <strong>{c.title}</strong>
              <small>₦{Number(c.price_ngn || 0).toLocaleString("en-NG")} · {!c.published ? "Draft" : n ? "Live" : "Coming soon"}</small>
              <small><i className={n ? "dot ok" : "dot warn"} /> {n ? `${n} video${n === 1 ? "" : "s"}` : "No videos"}</small>
            </button>
          );
        })}
      </section>

      {course && (
        <>
          <section className="adm-stats">
            <div><b>{cl.length}</b><span>lessons</span></div>
            <div><b>{withVideo.length}</b><span>with video</span></div>
            <div><b>{totalSecs ? fmtTotal(totalSecs) : "0m"}</b><span>total length</span></div>
            <div><b>{cl.filter((l) => l.is_preview).length}</b><span>free preview</span></div>
            {cl.length > withVideo.length && <p className="adm-warn">No video yet in {cl.length - withVideo.length} lesson{cl.length - withVideo.length === 1 ? "" : "s"}: {cl.filter((l) => !l.video_path).map((l) => `${l.position}. ${l.title}`).join(" · ")}. Use <b>Add video</b> on that lesson, or drop a file whose name starts with its number.</p>}
          </section>

          <ShowcaseCard ctx={ctx} course={course} />

          <section className="adm-card">
            <h2>Add videos <small>to {course.title} · ₦{Number(course.price_ngn || 0).toLocaleString("en-NG")}</small></h2>
            <label
              className={dragging ? "adm-drop over" : "adm-drop"}
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); addToQueue(e.dataTransfer.files); }}
            >
              <Icon name="upload" size={28} />
              <strong>Drop videos here, or click to choose</strong>
              <span>Up to {MAX_QUEUE} videos at a time, each up to {MAX_VIDEO_MINUTES} minutes. They queue in tutorial order (by file name) and upload one after another. Reorder them below before you press Upload.</span>
              <input type="file" accept="video/*" multiple hidden onChange={(e) => { addToQueue(e.target.files); e.target.value = ""; }} />
            </label>

            {(
              <>
                <h3 className="adm-sub">Lesson slots</h3>
                <ul className="adm-queue adm-slotmap">
                  {byPosition(cl).map((l) => {
                    const taken = Object.values(roomOf).find((r) => r?.room.id === l.id);
                    const queuedFile = taken ? queue.find((x) => roomOf[x.key]?.room.id === l.id) : null;
                    if (l.video_path && !queuedFile) return (
                      <li key={l.id} className="adm-slot-li"><div className="adm-slot occ" title="This lesson already has its video. To change it, use Replace on the lesson below.">
                        <span className="q-num">{l.position}</span><span><b>{l.title}</b> · Video {fmtDuration(l.duration_seconds)} · filled</span>
                      </div></li>
                    );
                    if (queuedFile) return (
                      <li key={l.id} className="adm-slot-li"><div className="adm-slot pend">
                        <span className="q-num">{l.position}</span><span><b>{l.title}</b> · {l.video_path ? "will be replaced by" : "will be filled by"} {queuedFile.file.name}</span>
                      </div></li>
                    );
                    return (
                      <li key={l.id} className="adm-slot-li"><label className="adm-slot">
                        <span className="q-num">{l.position}</span><span><b>{l.title}</b> · Open slot · click or drop a video</span>
                        <input type="file" accept="video/*" hidden disabled={queue.length >= MAX_QUEUE} onChange={(e) => { addToQueue(e.target.files, l.id); e.target.value = ""; }} />
                      </label></li>
                    );
                  })}
                </ul>
                <h3 className="adm-sub">Videos waiting to upload</h3>
                <ul className="adm-queue">
                  {queue.map((q, qi) => (
                    <li key={q.key} className={`q-${q.status}`}>
                      <span className="q-num" title="The lesson this video will go into">{roomOf[q.key] ? roomOf[q.key].room.position : newNo[q.key]}</span>
                      <div className="q-main">
                        <input value={q.title} disabled={q.status !== "ready" && q.status !== "error" && q.status !== "invalid"} onChange={(e) => patchQ(q.key, { title: e.target.value })} aria-label="Lesson title" />
                        {roomOf[q.key]?.mode === "fill" && <small className="q-len">Fills the empty lesson “{roomOf[q.key].room.title}” (lesson {roomOf[q.key].room.position})</small>}
                        {roomOf[q.key]?.mode === "replace" && (
                          <small className="q-warn">⚠ Lesson “{roomOf[q.key].room.title}” already has a video. This one will replace it (the old one goes to Recently deleted).{" "}
                            <button type="button" className="auth-link" onClick={() => patchQ(q.key, { asNew: true })}>Add as a new lesson instead</button></small>
                        )}
                        {!roomOf[q.key] && <small className="q-len">New lesson at the end (lesson {newNo[q.key]}){q.asNew && <>{" "}<button type="button" className="auth-link" onClick={() => patchQ(q.key, { asNew: false })}>Undo</button></>}</small>}
                        <small>
                          {q.info ? (q.info.unreadable ? "Length unknown" : <b className={q.info.duration > MAX_VIDEO_SECONDS ? "q-bad" : "q-len"}>{fmtDuration(q.info.duration)}</b>) : "Reading…"}
                          {q.info?.height ? ` · ${Math.min(q.info.width || q.info.height, q.info.height)}p` : ""} · {size(q.file.size)} · {q.file.name}
                          {q.file.size > 50 * MB && (q.status === "ready" || q.status === "invalid") ? " · over 50 MB, may be refused on the Free plan" : ""}
                        </small>
                        {q.status === "uploading" && <div className="dx-progress"><div style={{ width: `${q.pct * 100}%` }} /></div>}
                        {q.error && <small className="q-err">{q.error}.</small>}
                        {q.warn && !q.error && <small className="q-warn">⚠ {q.warn}.</small>}
                      </div>
                      <span className="q-state">
                        {q.status === "ready" && "Ready"}
                        {q.status === "uploading" && `${Math.round(q.pct * 100)}%`}
                        {q.status === "done" && "✓ Added"}
                        {q.status === "error" && "Failed"}
                        {q.status === "invalid" && "Too long"}
                      </span>
                      {(q.status === "ready" || q.status === "error" || q.status === "invalid") && (
                        <span className="q-tools">
                          <button type="button" className="adm-act arrow" onClick={() => moveQ(q.key, -1)} disabled={qi === 0 || running.current} aria-label="Move earlier">↑</button>
                          <button type="button" className="adm-act arrow" onClick={() => moveQ(q.key, 1)} disabled={qi === queue.length - 1 || running.current} aria-label="Move later">↓</button>
                          <button type="button" className="adm-act arrow" onClick={() => setQueue((x) => x.filter((y) => y.key !== q.key))} aria-label="Remove from list">×</button>
                        </span>
                      )}
                    </li>
                  ))}
                  {Array.from({ length: Math.max(MAX_QUEUE - queue.length, 0) }).map((_, k) => (
                    <li key={`slot${k}`} className="adm-slot-li">
                      <label className="adm-slot">
                        <span className="q-num">{lastPos + newCount + k + 1}</span>
                        <span>New lesson slot · click or drop a video</span>
                        <input type="file" accept="video/*" multiple hidden onChange={(e) => { addToQueue(e.target.files); e.target.value = ""; }} />
                      </label>
                    </li>
                  ))}
                </ul>
                {queue.length > 0 && (() => {
                  const ok = queue.filter((x) => x.status === "ready" || x.status === "error");
                  const secs = ok.reduce((t, x) => t + (x.info?.duration || 0), 0);
                  const bytes = ok.reduce((t, x) => t + x.file.size, 0);
                  return <p className="adm-qtotal">{ok.length} video{ok.length === 1 ? "" : "s"} ready · {secs ? fmtTotal(secs) : "length being read"} · {size(bytes)} in total</p>;
                })()}
                {!hasPreview && <label className="adm-check"><input type="checkbox" checked={firstPreview} onChange={(e) => setFirstPreview(e.target.checked)} /> Make the first video a free preview, so visitors can try the course before paying</label>}
                <button type="button" className="dx-solid-btn adm-go" disabled={uploading || queued === 0} onClick={uploadAll}>
                  <Icon name="upload" size={16} /> {uploading ? "Uploading… keep this page open" : `Upload ${queued} video${queued === 1 ? "" : "s"}`}
                </button>
              </>
            )}
          </section>

          <section className="adm-card">
            <h2>Modules <small>{course.title}</small></h2>
            {!modulesReady ? (
              <p className="muted adm-hint">Modules are not switched on yet. The database update <code>supabase/migrations/20261223000000_modules_and_lesson_details.sql</code> has to be applied first.</p>
            ) : (
              <>
                <p className="muted adm-hint">A module groups lessons, for example “Lesson 1: Your first cinematic AI video”. Students see the groups in the course contents. Lessons with no module stay at the top.</p>
                <ol style={{ listStyle: "none", padding: 0, margin: "10px 0", display: "grid", gap: 8 }}>
                  {modules.map((m, k) => (
                    <li key={`${m.id}-${m.title}-${m.summary}`} style={{ display: "grid", gap: 6, padding: 10, border: "1px solid var(--border)", borderRadius: 10 }}>
                      <input defaultValue={m.title} maxLength={120} aria-label="Module name"
                        onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== m.title && modOps.update(m, { title: e.target.value.trim() }, "Module renamed.")} />
                      <input defaultValue={m.summary} maxLength={400} placeholder="One line about this module (optional)" aria-label="Module summary"
                        onBlur={(e) => e.target.value.trim() !== m.summary && modOps.update(m, { summary: e.target.value.trim() }, "Summary saved.")} />
                      <div className="adm-lesson-actions">
                        <small className="muted">{cl.filter((l) => l.module_id === m.id).length} lesson(s)</small>
                        <button type="button" className="adm-act arrow" onClick={() => modOps.move(m, -1)} disabled={k === 0} aria-label="Move module up">↑</button>
                        <button type="button" className="adm-act arrow" onClick={() => modOps.move(m, 1)} disabled={k === modules.length - 1} aria-label="Move module down">↓</button>
                        <button type="button" className="adm-act danger" onClick={() => modOps.remove(m)} aria-label="Delete module"><Icon name="trash" size={15} /></button>
                      </div>
                    </li>
                  ))}
                </ol>
                <form className="adm-inline" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget; modOps.add(f.elements.moduleTitle.value).then(() => f.reset()); }}>
                  <input name="moduleTitle" maxLength={120} placeholder="New module name" aria-label="New module name" />
                  <button type="submit" className="dx-outline-btn">Add module</button>
                </form>
              </>
            )}
          </section>

          <section className="adm-card">
            <div className="adm-card-head">
              <h2>Lessons <small>{course.title}</small></h2>
              {cl.length > 1 && <button type="button" className="adm-act" onClick={ops.sortByTitle} title="Puts Ep 1, Ep 2, Ep 3… in order by their titles">Sort by title</button>}
            </div>
            {cl.length > 0 && <p className="muted adm-hint">Episode order is the number on the left. Type a new number and press Enter to move an episode, or use ↑ ↓.</p>}
            {replacePct !== null && <div className="adm-upload"><span>Uploading replacement… {Math.round(replacePct * 100)}%</span><div className="dx-progress"><div style={{ width: `${replacePct * 100}%` }} /></div></div>}
            {cl.length === 0 ? <p className="muted">No lessons yet. Add your first video above.</p> : (
              <ol className="adm-lessons">
                {cl.map((l, i) => <LessonRow key={l.id} l={l} i={i} total={cl.length} plans={plans} tierIds={tiersOf(l.id)} busy={busy} ops={ops} pdfStats={l.pdf_path ? dlStats("pdf", l.id) : null} modules={modules} modulesReady={modulesReady} hasCaptions={contentIds.includes(l.id)} />)}
              </ol>
            )}
          </section>

          <section className="adm-card">
            <h2>Downloads <small>prompt sheets, guides, assets</small></h2>
            {cFiles.length === 0 && <p className="muted">No files yet. Students can download these while their access is active.</p>}
            <ul className="adm-files">
              {cFiles.map((f) => (
                <li key={f.id}><Icon name="doc" size={18} /><span>{f.title}<small>{f.size_bytes ? size(f.size_bytes) : ""}{(() => { const s = dlStats("file", f.id); return ` · ${s.students} student${s.students === 1 ? "" : "s"} downloaded · ${s.total} download${s.total === 1 ? "" : "s"}`; })()}</small></span><button type="button" className="adm-act danger" onClick={() => removeDownload(f)} aria-label="Delete file"><Icon name="trash" size={15} /></button></li>
              ))}
            </ul>
            <div className="adm-inline">
              <input value={fileTitle} onChange={(e) => setFileTitle(e.target.value)} placeholder="Name shown to students (optional)" aria-label="File name shown to students" />
              <label className="dx-outline-btn adm-replace"><Icon name="upload" size={15} /> Add a file<input type="file" hidden disabled={busy} onChange={(e) => { addDownload(e.target.files[0]); e.target.value = ""; }} /></label>
            </div>
          </section>
        </>
      )}

      {playing && <PlayerModal supabase={supabase} lesson={playing} onClose={() => setPlaying(null)} />}
    </>
  );
}
