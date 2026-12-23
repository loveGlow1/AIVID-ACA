import Link from "next/link";
import { notFound } from "next/navigation";
import { publicClient } from "@/lib/supabase/public";
import CourseView from "@/components/CourseView";
import { FALLBACK_THUMBS, groupByModule } from "@/lib/academy";
import Brand from "@/components/Logo";

export const revalidate = 60;

async function load(slug) {
  const sb = publicClient();
  if (!sb) return null;
  const { data: course } = await sb.from("academy_courses").select("*").eq("slug", slug).eq("published", true).maybeSingle();
  if (!course) return null;
  const [outline, files, packages, links, ready, mods, clips] = await Promise.all([
    sb.rpc("academy_course_outline", { p_course: course.id }),
    sb.from("academy_course_files").select("id,title,position").eq("course_id", course.id).order("position"),
    sb.from("academy_packages").select("id,title,price_ngn,access_days,viewing_days,video_days,scope").eq("published", true).order("price_ngn"),
    sb.from("academy_package_courses").select("package_id,course_id").eq("course_id", course.id),
    sb.rpc("academy_ready_packages"),
    sb.from("academy_modules").select("id,course_id,position,title,summary,created_at").eq("course_id", course.id).order("position"),
    sb.from("academy_showcase").select("id,title,video_path,duration_seconds,position").eq("course_id", course.id).order("position")
  ]);
  const inIds = new Set((links.data || []).map((l) => l.package_id));
  const readyIds = new Set(ready.data || []);
  // only plans that include this course and really have video behind them
  const plans = (packages.data || []).filter((p) => readyIds.has(p.id) && (p.scope === "all" || inIds.has(p.id)));
  // modules are optional: until the modules migration is applied (or when a course has none) this stays empty and the list looks as before
  const modules = mods.error ? [] : mods.data || [];
  // lessons in the order they are shown, so the player and the list agree on what comes next
  const ordered = groupByModule(modules, outline.data || []).flatMap((g) => g.lessons.map((x) => x.lesson));
  return { course, outline: ordered, modules, files: files.data || [], plans, showcase: clips.error ? [] : clips.data || [] };
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const d = await load(slug);
  return { title: d ? `${d.course.title} — Learn Stark AI Video Academy` : "Course — Learn Stark AI Video Academy" };
}

export default async function CoursePage({ params }) {
  const { slug } = await params;
  const d = await load(slug);
  if (!d) notFound();
  const { course, outline, modules, files, plans, showcase } = d;
  const cover = course.thumbnail_path
    ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/academy-thumbs/${course.thumbnail_path}`
    : FALLBACK_THUMBS[course.slug] || null;

  return (
    <div className="site">
      <header className="navbar">
        <Link href="/" className="brand">
          <Brand />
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

      <main className="cp cp-wide">
        <Link href="/#courses" className="cp-back">← All courses</Link>
        <span className="section-label">COURSE{course.level ? ` · ${course.level.toUpperCase()}` : ""}</span>
        <h1>{course.title}</h1>
        {course.description && <p className="cp-desc">{course.description}</p>}

        <CourseView course={course} outline={outline} modules={modules} files={files} plans={plans} cover={cover} showcase={showcase} />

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
      </main>
    </div>
  );
}
