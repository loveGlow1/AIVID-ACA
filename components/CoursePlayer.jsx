"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";
import { preconnect } from "react-dom";
import { SUPPORT_EMAIL, supportMailto } from "@/lib/support";
import LiveClass from "@/components/LiveClass";
import { useLive } from "@/lib/live";
import { useMemo } from "react";
import { getOffline, removeOffline, listOffline, purgeOffline, saveOffline } from "@/lib/offline";
import { naira, fmtDate, daysLeft, isLifetime, accessText, fmtDuration, fmtTotal, downloadPrivate, safeName, groupByModule, numberedTitle, transcriptFromVtt, vttBlobUrl } from "@/lib/academy";

const TABS = [
  ["Overview", "doc"],
  ["Transcript", "doc"],
  ["Downloads", "download"],
  ["Reviews", "review"],
  ["Related Courses", "related"]
];

function Stars({ value, onPick, size = 18 }) {
  return (
    <span className="dx-stars">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          type="button"
          key={n}
          disabled={!onPick}
          className={n <= value ? "on" : ""}
          onClick={() => onPick?.(n)}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
        >
          <Icon name="star" size={size} fill />
        </button>
      ))}
    </span>
  );
}

export default function CoursePlayer({
  supabase, user, displayName, course, lessons: lessonsIn, modules = [], access, progress, onProgress,
  allCourses, purchasedCourses, onSelectCourse, onBrowse, files = [], downloads = [], onDownloaded
}) {
  // lessons in the order they are shown (modules first-to-last, lessons with no module first), so "next lesson" follows the list
  const lessons = useMemo(() => groupByModule(modules, lessonsIn).flatMap((g) => g.lessons.map((x) => x.lesson)), [modules, lessonsIn]);
  const groups = useMemo(() => groupByModule(modules, lessons), [modules, lessons]);
  const videoRef = useRef(null);
  const lastSave = useRef(0);
  const counted = useRef(false);
  const autoplay = useRef(false);

  // open on the lesson the student last watched (or the next one if they finished it); Lesson 1 for a new student
  const firstOpen = () => {
    let best = -1;
    lessons.forEach((l, i) => {
      const r = progress[l.id];
      if (r?.updated_at && (best === -1 || r.updated_at > progress[lessons[best].id].updated_at)) best = i;
    });
    if (best === -1) return 0;
    if (progress[lessons[best].id].completed && best < lessons.length - 1) return best + 1;
    return best;
  };
  const [idx, setIdx] = useState(firstOpen);
  const [tab, setTab] = useState("Overview");
  const [videoUrl, setVideoUrl] = useState(null);
  const [videoState, setVideoState] = useState("idle"); // idle | loading | ready | error
  const [videoError, setVideoError] = useState("");
  const [stats, setStats] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [reviewMsg, setReviewMsg] = useState("");
  const [dlMsg, setDlMsg] = useState("");

  const lesson = lessons[Math.min(idx, Math.max(lessons.length - 1, 0))];
  const active = access?.active;
  const filesOpen = !!access?.filesActive; // PDF and downloads can outlast the video

  // captions and transcript for the lesson being watched (a copy saved for offline use travels with the video)
  const [content, setContent] = useState(null);
  useEffect(() => {
    let off = false;
    setContent(null);
    if (!lesson?.id) return;
    (async () => {
      const saved = await getOffline(lesson.id);
      const fromSaved = saved && saved.userId === user.id ? { captions_vtt: saved.vtt || "", transcript: saved.transcript || "" } : null;
      if (typeof navigator !== "undefined" && !navigator.onLine) { if (!off) setContent(fromSaved || { captions_vtt: "", transcript: "" }); return; }
      const { data } = await supabase.from("academy_lesson_content").select("captions_vtt,transcript").eq("lesson_id", lesson.id).maybeSingle();
      if (!off) setContent(data || fromSaved || { captions_vtt: "", transcript: "" });
    })();
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson?.id, supabase]);
  const captionUrl = useMemo(() => (content?.captions_vtt ? vttBlobUrl(content.captions_vtt) : null), [content]);
  useEffect(() => () => { if (captionUrl) URL.revokeObjectURL(captionUrl); }, [captionUrl]);
  const transcriptText = content?.transcript || transcriptFromVtt(content?.captions_vtt);

  // lessons included in the student's plan (some lessons can be limited to higher plans)
  const [openIds, setOpenIds] = useState(() => {
    try { const c = JSON.parse(localStorage.getItem(`aa_open_${course.id}`) || "null"); return c ? new Set(c) : null; } catch { return null; }
  });
  const loadOpen = async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    const { data, error } = await supabase.rpc("academy_open_lessons", { p_course: course.id });
    if (error || !Array.isArray(data)) return;
    setOpenIds(new Set(data));
    try { localStorage.setItem(`aa_open_${course.id}`, JSON.stringify(data)); } catch {}
  };
  useEffect(() => { loadOpen(); /* eslint-disable-next-line */ }, [course.id, lessons.length, active]);
  useLive(supabase, ["academy_lesson_packages", "academy_purchases"], loadOpen);
  const isOpen = (l) => !openIds || openIds.has(l.id);
  const tierLocked = !!lesson && !isOpen(lesson);

  // offline copies saved on this device
  const [offlineMap, setOfflineMap] = useState({});
  const [saving, setSaving] = useState(null); // {id, pct}
  const [offMsg, setOffMsg] = useState("");
  const [online, setOnline] = useState(true);
  const refreshOffline = async () => setOfflineMap(Object.fromEntries((await listOffline()).filter((r) => r.userId === user.id).map((r) => [r.lessonId, r.size])));
  useEffect(() => {
    setOnline(navigator.onLine);
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener("online", on); window.addEventListener("offline", off);
    // copies of other accounts, or of an expired window, are removed
    purgeOffline(user.id, { [course.id]: access?.expiresAt }).then(refreshOffline);
    // viewing days that were played offline are counted once we're back online
    const flush = () => {
      try {
        const q = JSON.parse(localStorage.getItem("aa_pending_views") || "[]");
        if (q.length && navigator.onLine) { localStorage.removeItem("aa_pending_views"); [...new Set(q)].forEach((cid) => supabase.rpc("academy_register_view", { p_course: cid }).then(() => {})); }
      } catch {}
    };
    flush(); window.addEventListener("online", flush);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); window.removeEventListener("online", flush); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course.id]);
  // open the connection to the video storage before the first video request, so playback starts sooner
  useEffect(() => { try { if (process.env.NEXT_PUBLIC_SUPABASE_URL) preconnect(process.env.NEXT_PUBLIC_SUPABASE_URL, { crossOrigin: "anonymous" }); } catch {} }, []);
  const saveLesson = async () => {
    setOffMsg("");
    setSaving({ id: lesson.id, pct: 0 });
    try {
      await saveOffline(supabase, { lesson, userId: user.id, courseId: course.id, expiresAt: access?.expiresAt, content }, (pct) => setSaving({ id: lesson.id, pct }));
      await refreshOffline();
      setOffMsg("Saved. This lesson now plays without internet.");
    } catch (e) { setOffMsg(e.message || "Could not save this lesson."); }
    setSaving(null);
  };
  const dropLesson = async () => { await removeOffline(lesson.id); await refreshOffline(); setOffMsg("Removed from this device."); };
  const totalSeconds = lessons.reduce((s, l) => s + (l.duration_seconds || 0), 0);
  const myReview = reviews.find((r) => r.user_id === user.id);
  const others = allCourses.filter((c) => c.id !== course.id);

  // new course -> reset lesson
  useEffect(() => {
    setIdx(firstOpen());
    setTab("Overview");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course.id]);

  // signed video URL for the active lesson (storage policy re-checks the 31-day access)
  useEffect(() => {
    let cancelled = false;
    setVideoUrl(null);
    setVideoError("");
    if (!lesson?.video_path) return setVideoState("idle");
    if (!active) return setVideoState("idle");
    if (openIds && !openIds.has(lesson.id)) return setVideoState("idle");
    setVideoState("loading");
    let blobUrl = null;
    (async () => {
      // a copy saved on this device plays straight from it, no internet needed
      const saved = await getOffline(lesson.id);
      if (cancelled) return;
      if (saved && saved.userId === user.id && saved.blob) {
        // some phones refuse a saved file whose type is not "video/…", so it is always played as a video
        blobUrl = URL.createObjectURL(saved.blob.type && saved.blob.type.startsWith("video/") ? saved.blob : new Blob([saved.blob], { type: "video/mp4" }));
        setVideoUrl(blobUrl);
        return setVideoState("ready");
      }
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setVideoError("You're offline. Open this lesson once while online and tap “Save for offline” to watch it without internet.");
        return setVideoState("error");
      }
      const { data, error } = await supabase.storage.from("academy-videos").createSignedUrl(lesson.video_path, 7200);
      if (cancelled) return;
      if (error || !data) {
        setVideoError("This video can't be played right now. Your access may have just ended.");
        return setVideoState("error");
      }
      setVideoUrl(data.signedUrl);
      setVideoState("ready");
    })();
    return () => { cancelled = true; if (blobUrl) URL.revokeObjectURL(blobUrl); };
  }, [lesson?.id, lesson?.video_path, active, openIds, supabase]);

  const loadSocial = async () => {
    const [{ data: s }, { data: r }] = await Promise.all([
      supabase.rpc("academy_course_stats", { p_course: course.id }),
      supabase.from("academy_reviews").select("*").eq("course_id", course.id).order("created_at", { ascending: false })
    ]);
    setStats(Array.isArray(s) ? s[0] : s);
    setReviews(r || []);
  };
  useEffect(() => { loadSocial(); /* eslint-disable-next-line */ }, [course.id]);
  useLive(supabase, ["academy_reviews"], loadSocial);

  // progress
  const save = (completed) => {
    const v = videoRef.current;
    if (!v || !lesson) return;
    const pos = Math.floor(v.currentTime || 0);
    const done = completed || !!progress[lesson.id]?.completed;
    onProgress(lesson.id, { position_seconds: pos, completed: done });
    supabase.from("academy_progress").upsert(
      { user_id: user.id, lesson_id: lesson.id, position_seconds: pos, completed: done, updated_at: new Date().toISOString() },
      { onConflict: "user_id,lesson_id" }
    ).then(() => {});
  };

  const onTimeUpdate = () => {
    const v = videoRef.current;
    if (!v) return;
    const now = Date.now();
    if (now - lastSave.current > 10000) { lastSave.current = now; save(false); }
    if (v.duration && v.currentTime / v.duration >= 0.9 && !progress[lesson.id]?.completed) save(true);
  };

  const onLoadedMetadata = () => {
    const v = videoRef.current;
    const saved = progress[lesson.id];
    if (v && saved && !saved.completed && saved.position_seconds > 5 && saved.position_seconds < v.duration - 5) {
      v.currentTime = saved.position_seconds;
    }
    if (autoplay.current) { autoplay.current = false; v?.play().catch(() => {}); }
  };

  const onEnded = () => {
    save(true);
    if (idx < lessons.length - 1) { autoplay.current = true; setIdx(idx + 1); }
  };

  const pick = (i) => {
    if (i === idx) return;
    save(false);
    autoplay.current = true;
    setIdx(i);
  };

  // every file is tracked by its own id (never its name), so the student can see what they already have
  const dlOf = (kind, id) => {
    const rows = downloads.filter((d) => d.item_kind === kind && d.item_id === id);
    return rows.length ? { count: rows.length, last: rows.map((r) => r.created_at).sort().pop() } : null;
  };
  const download = async (bucket, path, name, kind, id) => {
    setDlMsg("");
    try {
      await downloadPrivate(supabase, bucket, path, name);
      if (kind && id) supabase.rpc("academy_log_download", { p_kind: kind, p_id: id }).then(({ error }) => { if (!error) onDownloaded?.(kind, id); });
    } catch (e) { setDlMsg(e.message || "Download failed"); }
  };
  const Done = ({ kind, id }) => { const d = dlOf(kind, id); return d ? <span className="dx-dl-done">✓ Downloaded {fmtDate(d.last)}{d.count > 1 ? ` · ${d.count}×` : ""}</span> : null; };

  const submitReview = async (e) => {
    e.preventDefault();
    setReviewMsg("");
    const { error } = await supabase.from("academy_reviews").insert({
      user_id: user.id, course_id: course.id, rating, comment: comment.trim(), author_name: displayName
    });
    if (error) return setReviewMsg(error.message);
    setComment("");
    loadSocial();
  };

  const pdfLessons = lessons.filter((l) => l.pdf_path);
  const allFiles = [
    ...files.map((f) => ({ key: f.id, title: f.title, label: /\.pdf$/i.test(f.file_path || "") && !/\(PDF[^)]*\)\s*$/i.test(f.title) ? `${f.title} (PDF)` : f.title, path: f.file_path, kind: "File", dk: "file", did: f.id })),
    ...pdfLessons.map((l) => ({ key: l.id, title: `${l.title} (PDF guide)`, label: `${l.title} (PDF guide)`, path: l.pdf_path, kind: "PDF Document", dk: "pdf", did: l.id }))
  ];

  // where the student stopped last, so Keep Learning can resume there
  const last = useMemo(() => {
    let best = null;
    lessons.forEach((l, i) => {
      const r = progress[l.id];
      if (r?.updated_at && (!best || r.updated_at > best.at)) best = { at: r.updated_at, i, l, pos: r.position_seconds || 0, done: !!r.completed };
    });
    if (!best) return null;
    if (best.done && best.i < lessons.length - 1) return { ...best, i: best.i + 1, l: lessons[best.i + 1], pos: 0, done: false, next: true };
    return best;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessons, progress]);

  return (
    <>
      <div className="dx-course-head">
        <div>
          <button className="dx-back" onClick={() => onSelectCourse(null)}>
            <Icon name="back" size={16} /> Back to Courses
          </button>
          <h1>{course.title}</h1>
          <div className="dx-meta">
            {stats?.review_count > 0
              ? <span><span className="dx-star"><Icon name="star" size={16} fill /></span> {stats.avg_rating} ({stats.review_count} review{stats.review_count > 1 ? "s" : ""})</span>
              : <span className="dx-new">New Release</span>}
            {(stats?.student_count ?? 0) >= 25 && <span><Icon name="users" size={16} /> {stats.student_count} students</span>}
            {lessons.length > 0 && <span><Icon name="list" size={16} /> {lessons.length} lesson{lessons.length === 1 ? "" : "s"}</span>}
            {totalSeconds > 0 && <span><Icon name="clock" size={16} /> {fmtTotal(totalSeconds)}</span>}
            {purchasedCourses.length > 1 && (
              <select className="dx-course-select" value={course.id} onChange={(e) => onSelectCourse(e.target.value)} aria-label="Switch course">
                {purchasedCourses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
            )}
          </div>
          <div className={active ? "dx-access ok" : "dx-access off"}>
            <Icon name={active ? "clock" : "lock"} size={14} />
            {accessText(access)}
          </div>
        </div>
        <button className="dx-outline-btn" onClick={() => setTab("Downloads")}>
          <Icon name="cloud" size={20} /> Download All Resources
        </button>
      </div>

      <div className="dx-player-grid">
        <div>
          <div className="dx-video">
            {videoState === "ready" && (
              <video
                ref={videoRef}
                key={lesson.id}
                src={videoUrl}
                controls
                playsInline
                preload="metadata"
                controlsList="nodownload noremoteplayback"
                disableRemotePlayback
                onContextMenu={(e) => e.preventDefault()}
                onTimeUpdate={onTimeUpdate}
                onLoadedMetadata={onLoadedMetadata}
                onPlay={() => {
                  if (counted.current) return;
                  counted.current = true;
                  if (!navigator.onLine) {
                    try { const q = JSON.parse(localStorage.getItem("aa_pending_views") || "[]"); q.push(course.id); localStorage.setItem("aa_pending_views", JSON.stringify(q)); } catch {}
                    return;
                  }
                  supabase.rpc("academy_register_view", { p_course: course.id }).then(() => {});
                }}
                onPause={() => save(false)}
                onEnded={onEnded}
              >
                {captionUrl && <track kind="captions" srcLang="en" label="English" src={captionUrl} />}
              </video>
            )}
            {videoState === "loading" && <div className="dx-video-msg">Loading video…</div>}
            {videoState === "error" && <div className="dx-video-msg err">{videoError}</div>}
            {videoState === "idle" && active && !lesson?.video_path && (
              <div className="dx-video-msg">
                <Icon name="play" size={28} />
                <p>{lessons.length === 0 ? (course.delivery === "live" ? "This course is taught live for now. See Live classes below to join." : "The first lesson is on its way to this course.") : "This lesson has no video yet."}</p>
                {access.viewing && <p className="dx-video-sub">A viewing day is only used when you press play, so nothing is used while you wait.</p>}
              </div>
            )}
            {active && tierLocked && (
              <div className="dx-lock">
                <Icon name="lock" size={34} />
                <h3>This lesson is in a higher plan</h3>
                <p>Your current plan doesn't include this lesson. Upgrade to unlock it.</p>
                <Link href="/plans" className="dx-solid-btn">See plans</Link>
              </div>
            )}
            {!active && (
              <div className="dx-lock">
                <Icon name="lock" size={34} />
                <h3>{access.reason === "video_ended" ? "Your video access has ended" : access.reason === "used" ? "You've used all your viewing days" : "Your access has ended"}</h3>
                <p>{access.reason === "video_ended"
                  ? `Renew the video to keep watching until ${fmtDate(access.expiresAt)}. Your PDF and downloads stay open until then too.`
                  : access.reason === "used" ? "Renew to get more viewing days for this course." : "Renew your access to keep watching this course."}</p>
                {access.reason === "video_ended" && course.renewal_price_ngn
                  ? <Link href={`/checkout?kind=renewal&id=${course.id}`} className="dx-solid-btn">Renew video — {naira(course.renewal_price_ngn)}</Link>
                  : <Link href={`/checkout?kind=course&id=${course.id}`} className="dx-solid-btn">Renew access — {naira(course.price_ngn)}</Link>}
              </div>
            )}
            {videoState !== "ready" && lesson && (
              <span className="dx-video-label">{/^\d+(\.\d+)*[.)]?\s/.test(lesson.title) ? lesson.title : `LESSON ${idx + 1} · ${lesson.title}`}</span>
            )}
          </div>
          {lesson && <h2 className="dx-lesson-title-h">{numberedTitle(idx, lesson.title)}</h2>}
          {lesson?.goal && <p className="dx-lesson-goal"><strong>Goal:</strong> {lesson.goal}</p>}
          {lesson?.description && <p className="dx-lesson-desc">{lesson.description}</p>}
          {lesson?.video_path && active && !tierLocked && (
            <div className="dx-offline">
              {offlineMap[lesson.id] ? (
                <>
                  <span className="dx-offline-ok"><Icon name="check" size={14} /> Saved on this device · plays without internet ({(offlineMap[lesson.id] / 1048576).toFixed(0)} MB)</span>
                  <button type="button" className="dx-outline-btn" onClick={dropLesson}>Remove</button>
                </>
              ) : saving?.id === lesson.id ? (
                <span className="dx-offline-prog">Saving for offline… {Math.round(saving.pct * 100)}%<span className="dx-progress"><span style={{ width: `${saving.pct * 100}%` }} /></span></span>
              ) : (
                <button type="button" className="dx-outline-btn" disabled={!online} onClick={saveLesson}>
                  <Icon name="download" size={16} /> Save for offline
                </button>
              )}
              {!offlineMap[lesson.id] && saving?.id !== lesson.id && <small>Saves this lesson on this device, so it plays without internet or mobile data. You can remove it any time.</small>}
              {!online && !offlineMap[lesson.id] && <small>Connect to the internet to save this lesson.</small>}
              {offMsg && <small>{offMsg}</small>}
            </div>
          )}
        </div>

        <aside className="dx-contents">
          <div className="dx-contents-head">
            <h3><Icon name="list" size={20} /> Course Contents</h3>
            <span>{lessons.length} Lesson{lessons.length === 1 ? "" : "s"}</span>
          </div>
          {lessons.length === 0 && <p className="dx-empty-note">Lessons will appear here once they are uploaded.</p>}
          {groups.map((g) => (
            <div key={g.module?.id || "loose"} className="dx-module">
              {g.module && (
                <div className="dx-module-head">
                  <strong>{g.module.title}</strong>
                  {g.module.summary && <small>{g.module.summary}</small>}
                </div>
              )}
              {g.lessons.map(({ lesson: l, index: i }) => (
                <button key={l.id} className={idx === i ? "dx-lesson active" : "dx-lesson"} onClick={() => pick(i)}>
                  <span className="dx-lesson-icon"><Icon name={active && isOpen(l) ? "play" : "lock"} size={12} fill={active && isOpen(l) && idx === i} /></span>
                  <span className="dx-lesson-title">{numberedTitle(i, l.title)}</span>
                  <small>{offlineMap[l.id] ? "Saved · " : ""}{fmtDuration(l.duration_seconds)}</small>
                  {progress[l.id]?.completed && <span className="dx-done"><Icon name="check" size={12} /></span>}
                </button>
              ))}
            </div>
          ))}
        </aside>
      </div>

      <div className="dx-tabs">
        {TABS.map(([label, icon]) => (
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
              <p>{course.description || "No description yet."}</p>
              <ul className="dx-checks">
                <li><Icon name="check" size={14} /> {lessons.length} step-by-step video lesson{lessons.length === 1 ? "" : "s"}</li>
                {pdfLessons.length > 0 && <li><Icon name="check" size={14} /> Downloadable PDF guide{pdfLessons.length > 1 ? "s" : ""}</li>}
                <li><Icon name="check" size={14} /> {access.lifetime ? "Lifetime access" : access.gift ? "Full access (gift)" : access.videoExpiresAt ? `Video until ${fmtDate(access.videoExpiresAt)}, then renew it to watch until ${fmtDate(access.expiresAt)}. PDF and downloads until ${fmtDate(access.expiresAt)}.` : access.viewing ? `${access.viewing.allowed} viewing days to use any time within your window. A day counts only when you press play.` : "Time-limited access: renew any time to keep watching"}</li>
              </ul>
            </>
          )}

          {tab === "Transcript" && (
            <>
              <h2>Transcript</h2>
              {lesson && <p className="muted">{numberedTitle(idx, lesson.title)}</p>}
              {transcriptText
                ? transcriptText.split(/\n{2,}/).map((para, k) => <p key={k}>{para}</p>)
                : <p className="dx-empty-note">{active && isOpen(lesson) ? "There is no transcript for this lesson yet." : "The transcript opens together with the lesson."}</p>}
              {captionUrl && <p className="muted">Captions are on the video: press the CC button in the video controls.</p>}
            </>
          )}

          {tab === "Downloads" && (
            <>
              <h2>Course Downloads</h2>
              {dlMsg && <p className="dx-err">{dlMsg}</p>}
              {allFiles.length === 0 && <p className="muted">This course has no extra files. The lesson videos are for watching in the academy.</p>}
              <div className="dx-file-list">
                {allFiles.map((f) => (
                  <div className="dx-file" key={f.key}>
                    <span className="dx-file-icon"><Icon name="doc" size={20} /></span>
                    <div><h3>{f.label}</h3><p>{f.kind} <Done kind={f.dk} id={f.did} /></p></div>
                    <button className="dx-outline-btn" disabled={!filesOpen} onClick={() => download("academy-files", f.path, safeName(f.title.replace(/ \(PDF guide\)$/, "") + (f.path.match(/\.[a-z0-9]+$/i)?.[0] || ".pdf")), f.dk, f.did)}>
                      <Icon name="download" size={16} /> {dlOf(f.dk, f.did) ? "Download again" : "Download"}
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === "Reviews" && (
            <>
              <h2>Reviews</h2>
              {active && !myReview && (
                <form className="dx-review-form" onSubmit={submitReview}>
                  <Stars value={rating} onPick={setRating} size={22} />
                  <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} placeholder="What did you think of this course?" rows={3} />
                  {reviewMsg && <p className="dx-err">{reviewMsg}</p>}
                  <button className="dx-solid-btn" type="submit">Post review</button>
                </form>
              )}
              {reviews.length === 0 && <p className="muted">No reviews yet. Be the first once you&apos;ve watched a lesson.</p>}
              {reviews.map((r) => (
                <div className="dx-review" key={r.id}>
                  <div><strong>{r.author_name}</strong> <Stars value={r.rating} size={13} /></div>
                  {r.comment && <p>{r.comment}</p>}
                  <small>{fmtDate(r.created_at)}</small>
                </div>
              ))}
            </>
          )}

          {tab === "Related Courses" && (
            <>
              <h2>Related Courses</h2>
              {others.length === 0 && <p className="muted">This is the only course on the academy right now.</p>}
              <div className="dx-file-list">
                {others.map((c) => (
                  <div className="dx-file" key={c.id}>
                    <div><h3>{c.title}</h3><p>{naira(c.price_ngn)} · {c.access_days} days access</p></div>
                    <Link href={`/courses/${c.slug}`} className="dx-outline-btn">View</Link>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>

        <section className="dx-downloads">
          <h3><Icon name="download" size={20} /> Your Downloads</h3>
          {allFiles.slice(0, 3).map((f) => (
            <button key={f.key} className="dx-outline-btn full" disabled={!filesOpen}
              onClick={() => download("academy-files", f.path, safeName(f.title.replace(/ \(PDF guide\)$/, "") + (f.path.match(/\.[a-z0-9]+$/i)?.[0] || ".pdf")), f.dk, f.did)}>
              <Icon name="doc" size={18} /> <span className="dx-btn-text">{f.label}</span>{dlOf(f.dk, f.did) && <span className="dx-dl-tick" title="Already downloaded">✓</span>}
            </button>
          ))}
          {allFiles.length > 3 && <button type="button" className="auth-link" onClick={() => setTab("Downloads")}>See all {allFiles.length} files</button>}
          {allFiles.length === 0 && <p className="dx-note">This course has no extra files.</p>}
        </section>

        <section className="dx-keep">
          <h3>Keep Learning</h3>
          {lessons.length === 0 ? (
            <p>Lessons will appear here as soon as they are added.</p>
          ) : last ? (
            <>
              <p>{last.next ? "Up next" : "Pick up where you left off"}: <strong>Lesson {last.i + 1}, {last.l.title}</strong>{!last.next && last.pos > 5 ? ` · ${fmtDuration(last.pos)} of ${fmtDuration(last.l.duration_seconds)}` : ""}</p>
              <button type="button" className="dx-solid-btn" disabled={!active} onClick={() => { window.scrollTo({ top: 0, behavior: "smooth" }); pick(last.i); }}>
                {last.next ? "Start next lesson" : last.pos > 5 ? "Resume" : "Start lesson"} →
              </button>
            </>
          ) : (
            <>
              <p>Start with <strong>Lesson 1, {lessons[0].title}</strong>.</p>
              <button type="button" className="dx-solid-btn" disabled={!active} onClick={() => { window.scrollTo({ top: 0, behavior: "smooth" }); pick(0); }}>Start learning →</button>
            </>
          )}
          <button type="button" className="auth-link" onClick={onBrowse}>Browse more courses</button>
        </section>

        {course.delivery === "live" && <LiveClass course={course} />}

        <section className="dx-downloads">
          <h3><Icon name="headset" size={20} /> Need help?</h3>
          <a className="dx-outline-btn full" href={supportMailto({ subject: `Help with ${course.title}`, body: `Course: ${course.title}\nLesson: ${lessons[idx]?.title || ""}\n\nMy question:\n` })}>
            <Icon name="headset" size={18} /> <span className="dx-btn-text">Email support</span>
          </a>
          <p className="dx-note">{SUPPORT_EMAIL}. We reply within 2 working days.</p>
        </section>
      </div>
    </>
  );
}
