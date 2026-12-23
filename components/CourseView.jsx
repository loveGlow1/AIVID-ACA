"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Icon from "@/components/Icon";
import MotionThumb from "@/components/MotionThumb";
import { callPay } from "@/lib/payments";
import { naira, fmtDuration, fmtTotal, planTerms, LIFETIME_DAYS, groupByModule, numberedTitle, transcriptFromVtt, vttBlobUrl } from "@/lib/academy";

/**
 * Public course page player. Lesson 1 (the free preview) loads straight away for everyone.
 * Any other lesson asks the visitor to enrol, unless they already own the course.
 */
const previewSrc = (path) => (path ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/academy-previews/${path}` : null);

export default function CourseView({ course, outline, modules = [], files, plans, cover, showcase = [] }) {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const videoRef = useRef(null);

  const firstPreview = Math.max(0, outline.findIndex((l) => l.is_preview && l.has_video));
  const hasPreview = outline.some((l) => l.is_preview && l.has_video);
  const [idx, setIdx] = useState(firstPreview);
  const [locked, setLocked] = useState(null); // the lesson the visitor tried to open
  const [url, setUrl] = useState(null);
  const [owned, setOwned] = useState(false);
  const [stats, setStats] = useState(null);

  const [paying, setPaying] = useState(false);
  const [payErr, setPayErr] = useState("");
  const sorted = useMemo(() => [...plans].sort((a, b) => a.price_ngn - b.price_ngn), [plans]);
  const best = sorted[0];
  // signed-in buyers go straight to Paystack; new visitors enter name + email first
  async function payNow(plan) {
    setPayErr("");
    setPaying(true);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return router.push(`/checkout?kind=package&id=${plan.id}`);
    const { ok, data } = await callPay("checkout", { kind: "package", id: plan.id }, session.access_token);
    if (ok && data.authorization_url) { window.location.href = data.authorization_url; return; }
    setPaying(false);
    setPayErr(data?.error || "Could not open Paystack. Please try again.");
  }

  const lesson = outline[idx];

  // captions and transcript: row-level security only returns them for the free preview, or for lessons this person can open
  const [content, setContent] = useState(null);
  useEffect(() => {
    let off = false;
    setContent(null);
    if (!lesson?.id || !lesson.has_video) return;
    supabase.from("academy_lesson_content").select("captions_vtt,transcript").eq("lesson_id", lesson.id).maybeSingle()
      .then(({ data }) => { if (!off) setContent(data || null); });
    return () => { off = true; };
  }, [lesson?.id, lesson?.has_video, supabase]);
  const captionUrl = useMemo(() => (content?.captions_vtt ? vttBlobUrl(content.captions_vtt) : null), [content]);
  useEffect(() => () => { if (captionUrl) URL.revokeObjectURL(captionUrl); }, [captionUrl]);
  const transcriptText = content?.transcript || transcriptFromVtt(content?.captions_vtt);
  const groups = useMemo(() => groupByModule(modules, outline), [modules, outline]);
  const totalSeconds = useMemo(() => outline.reduce((s, l) => s + (l.duration_seconds || 0), 0), [outline]);

  // does this visitor already own the course? and the public numbers (shown only once they mean something)
  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        const { data } = await supabase.rpc("academy_has_access", { p_course: course.id });
        setOwned(!!data);
      }
      const { data: s } = await supabase.rpc("academy_course_stats", { p_course: course.id });
      setStats(Array.isArray(s) ? s[0] : s);
    })();
  }, [supabase, course.id]);

  // load the selected free-preview video
  useEffect(() => {
    let cancelled = false;
    setUrl(null);
    if (!lesson || !lesson.is_preview || !lesson.has_video || locked) return;
    (async () => {
      const { data: row } = await supabase.from("academy_lessons").select("video_path").eq("id", lesson.id).maybeSingle();
      if (!row?.video_path) return;
      const { data } = await supabase.storage.from("academy-videos").createSignedUrl(row.video_path, 3600);
      if (!cancelled && data) setUrl(data.signedUrl);
    })();
    return () => { cancelled = true; };
  }, [supabase, lesson?.id, lesson?.is_preview, lesson?.has_video, locked]);

  const choose = (i) => {
    const l = outline[i];
    if (owned) return router.push("/dashboard");
    if (l.is_preview && l.has_video) { setLocked(null); setIdx(i); return; }
    setLocked(l);
  };

  const enrol = (
    <div className="cv-enrol">
      {sorted.map((p) => (
        <Link key={p.id} href={`/checkout?kind=package&id=${p.id}`} className="cv-plan">
          <span>
            <strong>{p.title}</strong>
            <small>{planTerms(p)}</small>
          </span>
          <b>{naira(p.price_ngn)}<em>Pay with Paystack →</em></b>
        </Link>
      ))}
    </div>
  );

  return (
    <>
      <div className="cv-meta">
        {stats?.review_count > 0
          ? <span><Icon name="star" size={15} fill /> {stats.avg_rating} ({stats.review_count} review{stats.review_count > 1 ? "s" : ""})</span>
          : <span className="cv-new">New Release</span>}
        {(stats?.student_count ?? 0) >= 25 && <span><Icon name="users" size={15} /> {stats.student_count} students</span>}
        {outline.length > 0 && <span><Icon name="list" size={15} /> {outline.length} lesson{outline.length === 1 ? "" : "s"}</span>}
        {totalSeconds > 0 && <span><Icon name="clock" size={15} /> {fmtTotal(totalSeconds)}</span>}
      </div>

      {!owned && (
        <div className="cv-buy">
          <div>
            {course.delivery === "live"
              ? <span className="cv-novideo">Live classes on Zoom and Telegram</span>
              : !outline.some((l) => l.has_video) && <span className="cv-novideo">No videos uploaded yet</span>}
            <span className="cv-buy-label">{best ? (sorted.length > 1 ? "From" : best.title) : "Price"}</span>
            <strong className="cv-buy-price">{naira(best ? best.price_ngn : course.price_ngn)}</strong>
            {best && <small>{planTerms(best)}{sorted.length > 1 ? ` · ${best.title}` : ""}</small>}
          </div>
          {best ? (
            <button type="button" className="btn btn-primary" disabled={paying} onClick={() => payNow(best)}>
              {paying ? "Opening Paystack…" : `Pay ${naira(best.price_ngn)} with Paystack`} <span className="arr">→</span>
            </button>
          ) : (
            <span className="btn btn-primary cv-off" aria-disabled="true">Not on sale yet</span>
          )}
          {sorted.length > 1 && <a href="#enrol" className="cv-buy-more">Compare all plans</a>}
          {payErr && <p className="auth-msg error" role="alert">{payErr}</p>}
        </div>
      )}

      {owned && (
        <div className="cv-owned">
          <span>You already own this course.</span>
          <Link href="/dashboard" className="btn btn-primary">Open in your library <span className="arr">→</span></Link>
        </div>
      )}

      <section className="cp-block">
        <div className="cv-layout">
          <div className="cv-player">
            {locked ? (
              <div className="cv-lock">
                <Icon name="lock" size={30} />
                <h3>Lesson {outline.indexOf(locked) + 1} is part of the full course</h3>
                <p>Enrol to keep watching. Your account opens the moment your payment is confirmed.</p>
                <a href="#enrol" className="btn btn-primary">See plans <span className="arr">→</span></a>
                {hasPreview && <button type="button" className="auth-link" onClick={() => { setLocked(null); setIdx(firstPreview); }}>Back to the free preview</button>}
              </div>
            ) : url ? (
              <video ref={videoRef} key={lesson.id} src={url} poster={cover || undefined} controls playsInline preload="metadata" controlsList="nodownload" onContextMenu={(e) => e.preventDefault()}>
                {captionUrl && <track kind="captions" srcLang="en" label="English" src={captionUrl} />}
              </video>
            ) : course.preview_path ? (
              <video key="opening-preview" src={previewSrc(course.preview_path)} poster={cover || undefined} controls playsInline preload="metadata" controlsList="nodownload" onContextMenu={(e) => e.preventDefault()} aria-label={`${course.title} preview`} />
            ) : cover ? (
              <div className="cv-cover"><MotionThumb src={cover} alt={course.title} shape="wide" /></div>
            ) : (
              <div className="cv-cover" />
            )}
            {lesson && !locked && lesson.is_preview && <span className="cv-badge">Free preview</span>}
            {transcriptText && !locked && url && (
              <details style={{ margin: "10px 2px 0" }}>
                <summary style={{ cursor: "pointer", color: "var(--muted)", fontSize: 14 }}>Transcript</summary>
                <div style={{ marginTop: 8, color: "#e5e7eb", fontSize: 14, lineHeight: 1.6 }}>
                  {transcriptText.split(/\n{2,}/).map((para, k) => <p key={k} style={{ margin: "0 0 10px" }}>{para}</p>)}
                </div>
              </details>
            )}
            {lesson?.goal && !locked && <p style={{ margin: "10px 2px 0", color: "#e5e7eb", fontSize: 14 }}><strong>Goal:</strong> {lesson.goal}</p>}
          </div>

          <aside className="cv-lessons">
            <div className="cv-lessons-head"><h3><Icon name="list" size={18} /> Course Contents</h3><span>{outline.length} lesson{outline.length === 1 ? "" : "s"}</span></div>
            {groups.map((g) => (
              <div key={g.module?.id || "loose"}>
                {g.module && (
                  <div style={{ padding: "12px 18px 6px", borderTop: "1px solid var(--border)", display: "grid", gap: 2 }}>
                    <strong style={{ color: "#fff", fontSize: 14 }}>{g.module.title}</strong>
                    {g.module.summary && <small style={{ color: "var(--muted)" }}>{g.module.summary}</small>}
                  </div>
                )}
                {g.lessons.map(({ lesson: l, index: i }) => (
                  <button key={l.id} className={i === idx && !locked ? "cv-lesson active" : "cv-lesson"} onClick={() => choose(i)}>
                    <span className="cv-ico"><Icon name={l.is_preview || owned ? "play" : "lock"} size={12} fill={l.is_preview} /></span>
                    <span className="cv-title">{numberedTitle(i, l.title)}{l.is_preview && <em>Free preview</em>}</span>
                    <small>{fmtDuration(l.duration_seconds)}</small>
                  </button>
                ))}
              </div>
            ))}
          </aside>
        </div>
      </section>

      {showcase.length > 0 && (
        <section className="cp-block">
          <h2>What you&apos;ll make</h2>
          <div className="cv-showcase">
            {showcase.map((c) => (
              <figure key={c.id}>
                <video src={previewSrc(c.video_path)} poster={cover || undefined} controls playsInline preload="metadata" controlsList="nodownload" onContextMenu={(e) => e.preventDefault()} />
                {c.title && <figcaption>{c.title}</figcaption>}
              </figure>
            ))}
          </div>
        </section>
      )}

      {files.length > 0 && (
        <section className="cp-block">
          <h2>Downloads included</h2>
          <ul className="cv-files">
            {files.map((f) => (
              <li key={f.id}>
                <Icon name="doc" size={18} />
                <span>{f.title}</span>
                {owned ? <Link href="/dashboard#downloads">Open in library</Link> : <small><Icon name="lock" size={12} /> Unlocks when you enrol</small>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {!owned && (
        <section className="cp-block" id="enrol">
          <h2>Enrol</h2>
          {plans.length === 0 ? <p className="muted">This course is not on sale at the moment.</p> : enrol}
          <p className="cp-note">Pay securely with Paystack. Your account is created as soon as payment is confirmed.</p>
        </section>
      )}
    </>
  );
}
