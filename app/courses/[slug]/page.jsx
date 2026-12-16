import Link from "next/link";
import { notFound } from "next/navigation";
import { publicClient } from "@/lib/supabase/public";
import MotionThumb from "@/components/MotionThumb";
import { naira, fmtDuration, fmtTotal, LIFETIME_DAYS, FALLBACK_THUMBS } from "@/lib/academy";

export const revalidate = 60;

async function load(slug) {
  const sb = publicClient();
  if (!sb) return null;
  const { data: course } = await sb.from("academy_courses").select("*").eq("slug", slug).eq("published", true).maybeSingle();
  if (!course) return null;
  const [lessons, packages, links] = await Promise.all([
    sb.rpc("academy_course_lessons", { p_course: course.id }),
    sb.from("academy_packages").select("id,title,price_ngn,access_days,viewing_days,scope").eq("published", true).order("price_ngn"),
    sb.from("academy_package_courses").select("package_id,course_id").eq("course_id", course.id)
  ]);
  const inIds = new Set((links.data || []).map((l) => l.package_id));
  const plans = (packages.data || []).filter((p) => p.scope === "all" || inIds.has(p.id));
  return { course, lessons: lessons.data || [], plans };
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const d = await load(slug);
  return { title: d ? `${d.course.title} — AI Video Academy` : "Course — AI Video Academy" };
}

export default async function CoursePage({ params }) {
  const { slug } = await params;
  const d = await load(slug);
  if (!d) notFound();
  const { course, lessons, plans } = d;
  const previewUrl = course.preview_path
    ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/academy-previews/${course.preview_path}`
    : null;
  const cover = course.thumbnail_path
    ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/academy-thumbs/${course.thumbnail_path}`
    : FALLBACK_THUMBS[course.slug] || null;
  const total = lessons.reduce((s, l) => s + (l.duration_seconds || 0), 0);

  return (
    <div className="site">
      <header className="navbar">
        <Link href="/" className="brand">
          <span className="brand-icon">▶</span>
          <span>AI Video<br />Academy</span>
        </Link>
        <nav className="nav-links">
          <Link href="/">Home</Link>
          <Link href="/#courses">Courses</Link>
          <Link href="/plans">Pricing</Link>
        </nav>
        <div className="nav-actions">
          <Link href="/login" className="btn btn-outline">Sign In</Link>
        </div>
      </header>

      <main className="cp">
        <Link href="/#courses" className="cp-back">← All courses</Link>
        <span className="section-label">COURSE{course.level ? ` · ${course.level.toUpperCase()}` : ""}</span>
        <h1>{course.title}</h1>
        {course.description && <p className="cp-desc">{course.description}</p>}

        {!previewUrl && cover && <div className="cp-cover"><MotionThumb src={cover} alt={course.title} shape="wide" /></div>}

        {previewUrl && (
          <section className="cp-block">
            <h2>Watch a free preview</h2>
            <video className="cp-video" src={previewUrl} poster={cover || undefined} controls playsInline preload="metadata" />
          </section>
        )}

        {course.outcomes?.length > 0 && (
          <section className="cp-block">
            <h2>What you&apos;ll learn</h2>
            <ul className="cp-outcomes">
              {course.outcomes.map((o) => (
                <li key={o}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>
                  <span>{o}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {lessons.length > 0 && (
          <section className="cp-block">
            <h2>Curriculum <small>{lessons.length} lesson{lessons.length === 1 ? "" : "s"} · {fmtTotal(total)}</small></h2>
            <ol className="cp-lessons">
              {lessons.map((l, i) => (
                <li key={`${l.position}-${l.title}`}>
                  <b>{i + 1}</b>
                  <span>{l.title}</span>
                  <small>{fmtDuration(l.duration_seconds)}</small>
                </li>
              ))}
            </ol>
            <p className="cp-note">Full lessons unlock when you enrol.</p>
          </section>
        )}

        <section className="cp-block" id="enrol">
          <h2>Enrol</h2>
          {plans.length === 0 ? (
            <p className="muted">This course isn&apos;t on sale right now.</p>
          ) : (
            <div className="cp-plans">
              {plans.map((p) => (
                <div className="cp-plan" key={p.id}>
                  <div>
                    <strong>{p.title}</strong>
                    <small>{p.viewing_days ? `${p.viewing_days} viewing days · within ${p.access_days} days` : p.access_days >= LIFETIME_DAYS ? "Lifetime access" : `${p.access_days} days access`}</small>
                  </div>
                  <span className="cp-price">{naira(p.price_ngn)}</span>
                  <Link href={`/checkout?kind=package&id=${p.id}`} className="btn btn-primary">Enrol Now</Link>
                </div>
              ))}
            </div>
          )}
          <p className="cp-note">Pay securely with Paystack. Your account is created as soon as payment is confirmed.</p>
        </section>
      </main>
    </div>
  );
}
