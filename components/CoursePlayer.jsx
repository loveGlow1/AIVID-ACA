"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";
import { useLive } from "@/lib/live";
import { naira, fmtDate, daysLeft, isLifetime, fmtDuration, fmtTotal, downloadPrivate, safeName } from "@/lib/academy";

const TABS = [
  ["Overview", "doc"],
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
  supabase, user, displayName, course, lessons, access, progress, onProgress,
  allCourses, purchasedCourses, onSelectCourse, onBrowse
}) {
  const videoRef = useRef(null);
  const lastSave = useRef(0);
  const counted = useRef(false);
  const autoplay = useRef(false);

  const firstOpen = () => {
    const i = lessons.findIndex((l) => !progress[l.id]?.completed);
    return i === -1 ? 0 : i;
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
    setVideoState("loading");
    supabase.storage.from("academy-videos").createSignedUrl(lesson.video_path, 7200).then(({ data, error }) => {
      if (cancelled) return;
      if (error || !data) {
        setVideoError("This video can't be played right now. Your access may have just ended.");
        return setVideoState("error");
      }
      setVideoUrl(data.signedUrl);
      setVideoState("ready");
    });
    return () => { cancelled = true; };
  }, [lesson?.id, lesson?.video_path, active, supabase]);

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

  const download = async (bucket, path, name) => {
    setDlMsg("");
    try { await downloadPrivate(supabase, bucket, path, name); }
    catch (e) { setDlMsg(e.message || "Download failed"); }
  };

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

  return (
    <>
      <div className="dx-course-head">
        <div>
          <button className="dx-back" onClick={() => onSelectCourse(null)}>
            <Icon name="back" size={16} /> Back to Courses
          </button>
          <h1>{course.title}</h1>
          <div className="dx-meta">
            <span>
              <span className="dx-star"><Icon name="star" size={16} fill /></span>
              {stats?.review_count > 0 ? `${stats.avg_rating} (${stats.review_count} review${stats.review_count > 1 ? "s" : ""})` : "No reviews yet"}
            </span>
            <span><Icon name="users" size={16} /> {stats?.student_count ?? 0} student{stats?.student_count === 1 ? "" : "s"}</span>
            {totalSeconds > 0 && <span><Icon name="clock" size={16} /> {fmtTotal(totalSeconds)}</span>}
            {purchasedCourses.length > 1 && (
              <select className="dx-course-select" value={course.id} onChange={(e) => onSelectCourse(e.target.value)} aria-label="Switch course">
                {purchasedCourses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
            )}
          </div>
          <div className={active ? "dx-access ok" : "dx-access off"}>
            <Icon name={active ? "clock" : "lock"} size={14} />
            {active
              ? (isLifetime(access.expiresAt)
                  ? "Lifetime access"
                  : access.viewing
                    ? `${access.viewing.used} of ${access.viewing.allowed} viewing days used · window ends ${fmtDate(access.expiresAt)}`
                    : `Access until ${fmtDate(access.expiresAt)} · ${daysLeft(access.expiresAt)} day${daysLeft(access.expiresAt) === 1 ? "" : "s"} left`)
              : access.reason === "used"
                ? `All ${access.viewing?.allowed ?? ""} viewing days used`
                : `Access ended ${fmtDate(access.expiresAt)}`}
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
                controlsList={course.allow_download ? undefined : "nodownload"}
                onContextMenu={course.allow_download ? undefined : (e) => e.preventDefault()}
                onTimeUpdate={onTimeUpdate}
                onLoadedMetadata={onLoadedMetadata}
                onPlay={() => {
                  if (counted.current) return;
                  counted.current = true;
                  supabase.rpc("academy_register_view", { p_course: course.id }).then(() => {});
                }}
                onPause={() => save(false)}
                onEnded={onEnded}
              />
            )}
            {videoState === "loading" && <div className="dx-video-msg">Loading video…</div>}
            {videoState === "error" && <div className="dx-video-msg err">{videoError}</div>}
            {videoState === "idle" && active && !lesson?.video_path && (
              <div className="dx-video-msg">
                <Icon name="play" size={28} />
                <p>{lessons.length === 0 ? "Lessons are being added to this course." : "This lesson's video is coming soon."}</p>
                {access.viewing && <p className="dx-video-sub">A viewing day is only used when you press play, so nothing is used while you wait.</p>}
              </div>
            )}
            {!active && (
              <div className="dx-lock">
                <Icon name="lock" size={34} />
                <h3>{access.reason === "used" ? "You've used all your viewing days" : "Your access has ended"}</h3>
                <p>{access.reason === "used" ? "Renew to get more viewing days for this course." : "Renew your access to keep watching this course."}</p>
                <Link href={`/checkout?kind=course&id=${course.id}`} className="dx-solid-btn">Renew access — {naira(course.price_ngn)}</Link>
              </div>
            )}
            {videoState !== "ready" && lesson && (
              <span className="dx-video-label">LESSON {idx + 1} · {lesson.title}</span>
            )}
          </div>
          {lesson && <h2 className="dx-lesson-title-h">{idx + 1}. {lesson.title}</h2>}
        </div>

        <aside className="dx-contents">
          <div className="dx-contents-head">
            <h3><Icon name="list" size={20} /> Course Contents</h3>
            <span>{lessons.length} Lesson{lessons.length === 1 ? "" : "s"}</span>
          </div>
          {lessons.length === 0 && <p className="dx-empty-note">Lessons will appear here once they are uploaded.</p>}
          {lessons.map((l, i) => (
            <button key={l.id} className={idx === i ? "dx-lesson active" : "dx-lesson"} onClick={() => pick(i)}>
              <span className="dx-lesson-icon"><Icon name={active ? "play" : "lock"} size={12} fill={active && idx === i} /></span>
              <span className="dx-lesson-title">{i + 1}. {l.title}</span>
              <small>{fmtDuration(l.duration_seconds)}</small>
              {progress[l.id]?.completed && <span className="dx-done"><Icon name="check" size={12} /></span>}
            </button>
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
                <li><Icon name="check" size={14} /> {isLifetime(access.expiresAt) ? "Lifetime access" : (access.viewing ? `${access.viewing.allowed} viewing days to use any time within your window. A day counts only when you press play.` : "Time-limited access: renew any time to keep watching")}</li>
              </ul>
            </>
          )}

          {tab === "Downloads" && (
            <>
              <h2>Course Downloads</h2>
              {dlMsg && <p className="dx-err">{dlMsg}</p>}
              {pdfLessons.length === 0 && !course.allow_download && <p className="muted">No downloadable files for this course yet.</p>}
              <div className="dx-file-list">
                {pdfLessons.map((l) => (
                  <div className="dx-file" key={l.id}>
                    <span className="dx-file-icon"><Icon name="doc" size={20} /></span>
                    <div><h3>{l.title} — PDF guide</h3><p>PDF Document</p></div>
                    <button className="dx-outline-btn" disabled={!active} onClick={() => download("academy-files", l.pdf_path, safeName(`${l.title}.pdf`))}>
                      <Icon name="download" size={16} /> Download
                    </button>
                  </div>
                ))}
                {course.allow_download && lessons.filter((l) => l.video_path).map((l) => (
                  <div className="dx-file" key={l.id + "v"}>
                    <span className="dx-file-icon"><Icon name="play" size={20} /></span>
                    <div><h3>{l.title}</h3><p>MP4 Video</p></div>
                    <button className="dx-outline-btn" disabled={!active} onClick={() => download("academy-videos", l.video_path, safeName(`${l.title}.mp4`))}>
                      <Icon name="download" size={16} /> Download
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
              {others.length === 0 && <p className="muted">More courses are coming soon.</p>}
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
          {course.allow_download ? (
            <button className="dx-solid-btn" disabled={!active || !lesson?.video_path}
              onClick={() => download("academy-videos", lesson.video_path, safeName(`${lesson.title}.mp4`))}>
              <Icon name="play" size={16} fill /> Download Video (MP4)
            </button>
          ) : (
            <p className="dx-note">Videos stream inside the player while your access is active.</p>
          )}
          <button className="dx-outline-btn full" disabled={!active || !lesson?.pdf_path}
            title={lesson?.pdf_path ? "" : "No PDF for this lesson"}
            onClick={() => download("academy-files", lesson.pdf_path, safeName(`${lesson.title}.pdf`))}>
            <Icon name="doc" size={18} /> Download PDF Guide
          </button>
        </section>

        <section className="dx-keep">
          <h3>Keep Learning</h3>
          <p>Explore more premium AI video tutorials today.</p>
          <button type="button" className="dx-solid-btn" onClick={onBrowse}>Browse More Courses →</button>
        </section>
      </div>
    </>
  );
}
