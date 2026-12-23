"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";
import { callPay } from "@/lib/payments";
import { naira, fmtTotal, LIFETIME_DAYS } from "@/lib/academy";

/** Quick look at a course + its plan, with a one-click Paystack payment for signed-in students. */
export default function QuickBuy({ supabase, course, offer, ready, img, lessons, noVideo, planCourses, onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const total = lessons.reduce((s, l) => s + (l.duration_seconds || 0), 0);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [onClose]);

  async function pay() {
    setError("");
    setBusy(true);
    const { data: { session } } = await supabase.auth.getSession();
    const { ok, data } = await callPay("checkout", { kind: "package", id: offer.id }, session?.access_token);
    if (ok && data.authorization_url) { window.location.href = data.authorization_url; return; }
    setBusy(false);
    setError(data?.error || "Could not open Paystack. Please try again.");
  }

  const terms = offer
    ? offer.video_days ? `${offer.video_days} days of video and ${offer.access_days} days of PDF and downloads, one payment. After the video ends you can renew it until day ${offer.access_days}.`
      : offer.viewing_days ? `${offer.viewing_days} viewing days, use them on any days within ${offer.access_days} days. A day counts only when you press play.`
      : offer.access_days >= LIFETIME_DAYS ? "Lifetime access, one payment." : `${offer.access_days}-day access, one payment. No auto-renewal.`
    : "";

  return (
    <div className="qb-back" onClick={onClose} role="presentation">
      <div className="qb" role="dialog" aria-modal="true" aria-label={course.title} onClick={(e) => e.stopPropagation()}>
        <button className="qb-x" onClick={onClose} aria-label="Close">×</button>
        {img && <div className="qb-img"><img src={img} alt="" />{course.level && <span className="dx-level">{course.level}</span>}</div>}
        <div className="qb-body">
          <h2>{course.title}</h2>
          <p className="qb-desc">{course.description}</p>
          {(course.outcomes || []).length > 0 && (
            <ul className="qb-list">{course.outcomes.slice(0, 4).map((o, i) => <li key={i}><Icon name="check" size={14} /> {o}</li>)}</ul>
          )}
          {noVideo && <span className="dx-novideo"><Icon name="clock" size={12} /> No videos uploaded yet</span>}
          <div className="qb-meta">
            {lessons.length > 0 && <span><Icon name="list" size={14} /> {lessons.length} lesson{lessons.length === 1 ? "" : "s"}</span>}
            {total > 0 && <span><Icon name="clock" size={14} /> {fmtTotal(total)}</span>}
          </div>

          {offer ? (
            <div className="qb-plan">
              <div>
                <small>YOUR PLAN</small>
                <strong>{offer.title}</strong>
                {planCourses.length > 0 && <p>Includes: {planCourses.join(", ")}</p>}
                <p>{terms}</p>
              </div>
              <b>{naira(offer.price_ngn)}</b>
            </div>
          ) : <p className="muted">This course is not on sale yet.</p>}

          {error && <p className="dx-err" role="alert">{error}</p>}
          {offer && (ready
            ? <button className="dx-solid-btn qb-pay" disabled={busy} onClick={pay}>{busy ? "Opening Paystack…" : `Pay ${naira(offer.price_ngn)} with Paystack →`}</button>
            : <span className="dx-solid-btn dx-off qb-pay" aria-disabled="true">Not on sale yet</span>)}
          <Link href={`/courses/${course.slug}`} className="qb-more">See the full course page</Link>
          <p className="qb-fine">Secure payment by Paystack · cards, bank transfer, USSD</p>
        </div>
      </div>
    </div>
  );
}
