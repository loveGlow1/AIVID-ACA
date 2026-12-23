// "Recently deleted": before a course or lesson is deleted, a full copy of its rows is kept in academy_trash,
// and its video and PDF files are left in storage. Restoring puts everything back with the same ids.
// Not restored: students' own watch progress and viewing-day counts (their rows are private to each student).

const one = (r, what) => { if (r?.error) throw new Error(`${what}: ${r.error.message}`); return r?.data || []; };
// a missing table (a migration that has not been applied) is treated as "nothing there"
const soft = (r) => (r?.error ? [] : r?.data || []);

async function insertAll(supabase, table, rows, what, onConflict) {
  if (!rows?.length) return;
  const res = await supabase.from(table).upsert(rows, { ...(onConflict ? { onConflict } : {}), ignoreDuplicates: true });
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
}

/** Save a copy of a course (with everything under it) to the trash. Throws if the copy could not be saved. */
export async function trashCourse(supabase, c) {
  const by = (t, col = "course_id") => supabase.from(t).select("*").eq(col, c.id);
  const [lessons, modules, files, pkgs, purchases, reviews, orders, showcase] = await Promise.all([
    by("academy_lessons"), by("academy_modules"), by("academy_course_files"), by("academy_package_courses"),
    by("academy_purchases"), by("academy_reviews"), supabase.from("academy_orders").select("id").eq("course_id", c.id), by("academy_showcase")
  ]);
  const ls = one(lessons, "reading lessons");
  const ids = ls.map((l) => l.id);
  const [tiers, content] = ids.length
    ? await Promise.all([supabase.from("academy_lesson_packages").select("*").in("lesson_id", ids), supabase.from("academy_lesson_content").select("*").in("lesson_id", ids)])
    : [{ data: [] }, { data: [] }];
  const payload = {
    course: c, lessons: ls, modules: soft(modules), course_files: one(files, "reading files"), package_courses: one(pkgs, "reading plans"),
    purchases: one(purchases, "reading purchases"), reviews: one(reviews, "reading reviews"), order_ids: one(orders, "reading orders").map((o) => o.id),
    lesson_packages: one(tiers, "reading lesson plans"), lesson_content: soft(content), showcase: soft(showcase)
  };
  const summary = `${ls.length} lesson${ls.length === 1 ? "" : "s"}, ${payload.purchases.length} purchase${payload.purchases.length === 1 ? "" : "s"}`;
  const { data, error } = await supabase.from("academy_trash").insert({ kind: "course", title: c.title, summary, payload }).select("id").single();
  if (error) throw new Error(`Could not keep a copy, so nothing was deleted: ${error.message}`);
  return data.id; // so the page can offer Undo straight away
}

/** Save a copy of one lesson to the trash. Throws if the copy could not be saved. */
export async function trashLesson(supabase, l, courseTitle) {
  const [tiers, content] = await Promise.all([
    supabase.from("academy_lesson_packages").select("*").eq("lesson_id", l.id),
    supabase.from("academy_lesson_content").select("*").eq("lesson_id", l.id)
  ]);
  const payload = { lesson: l, lesson_packages: one(tiers, "reading lesson plans"), lesson_content: soft(content) };
  const { error } = await supabase.from("academy_trash").insert({ kind: "lesson", title: l.title, summary: courseTitle ? `from ${courseTitle}` : "", payload });
  if (error) throw new Error(`Could not keep a copy, so nothing was deleted: ${error.message}`);
}

/** Save a reference to a lesson's video to the trash. The file itself stays in storage. */
export async function trashVideo(supabase, l) {
  const payload = { lesson_id: l.id, title: l.title, video_path: l.video_path, duration_seconds: l.duration_seconds };
  const { error } = await supabase.from("academy_trash").insert({ kind: "video", title: `Video of ${l.title}`, summary: `${Math.round((l.duration_seconds || 0) / 60 * 10) / 10} min`, payload });
  if (error) throw new Error(`Could not keep a copy, so nothing was deleted: ${error.message}`);
}

/** Put a trashed course, lesson or video back, then remove it from the trash. */
export async function restoreTrash(supabase, id) {
  const { data: row, error } = await supabase.from("academy_trash").select("*").eq("id", id).maybeSingle();
  if (error || !row) throw new Error(error?.message || "That item is no longer in the trash.");
  const p = row.payload;
  if (row.kind === "video") {
    const cur = await supabase.from("academy_lessons").select("id,video_path").eq("id", p.lesson_id).maybeSingle();
    if (!cur.data) throw new Error("The lesson this video belonged to no longer exists. Restore the lesson first.");
    if (cur.data.video_path) throw new Error("That lesson already has a video. Delete it first if you want the old one back.");
    const r = await supabase.from("academy_lessons").update({ video_path: p.video_path, duration_seconds: p.duration_seconds }).eq("id", p.lesson_id);
    if (r.error) throw new Error(r.error.message);
  } else if (row.kind === "course") {
    const c = p.course;
    const clash = await supabase.from("academy_courses").select("id,slug").or(`id.eq.${c.id},slug.eq.${c.slug}`).limit(1);
    if (clash.data?.length) throw new Error(`There is already a course with the same address (“${c.slug}”). Rename or delete that one first.`);
    await insertAll(supabase, "academy_courses", [c], "course");
    await insertAll(supabase, "academy_modules", p.modules, "modules");
    await insertAll(supabase, "academy_lessons", p.lessons, "lessons");
    await insertAll(supabase, "academy_lesson_packages", p.lesson_packages, "lesson plans", "lesson_id,package_id");
    await insertAll(supabase, "academy_lesson_content", p.lesson_content, "captions");
    await insertAll(supabase, "academy_course_files", p.course_files, "files");
    await insertAll(supabase, "academy_package_courses", p.package_courses, "plans", "package_id,course_id");
    await insertAll(supabase, "academy_showcase", p.showcase, "showcase clips");
    await insertAll(supabase, "academy_purchases", p.purchases, "purchases");
    await insertAll(supabase, "academy_reviews", p.reviews, "reviews");
    if (p.order_ids?.length) { const r = await supabase.from("academy_orders").update({ course_id: c.id }).in("id", p.order_ids); if (r.error) throw new Error(`orders: ${r.error.message}`); }
  } else {
    const l = p.lesson;
    const course = await supabase.from("academy_courses").select("id").eq("id", l.course_id).maybeSingle();
    if (!course.data) throw new Error("The course this lesson belonged to no longer exists. Restore the course first.");
    let lesson = l;
    if (l.module_id) { const m = await supabase.from("academy_modules").select("id").eq("id", l.module_id).maybeSingle(); if (!m.data) lesson = { ...l, module_id: null }; }
    await insertAll(supabase, "academy_lessons", [lesson], "lesson");
    await insertAll(supabase, "academy_lesson_packages", p.lesson_packages, "lesson plans", "lesson_id,package_id");
    await insertAll(supabase, "academy_lesson_content", p.lesson_content, "captions");
  }
  await supabase.from("academy_trash").delete().eq("id", id);
  return row.title;
}

/** Delete a trashed item for good, together with its video and PDF files. */
export async function purgeTrash(supabase, id) {
  const { data: row } = await supabase.from("academy_trash").select("*").eq("id", id).maybeSingle();
  if (row) {
    const p = row.payload;
    const lessons = row.kind === "course" ? p.lessons || [] : row.kind === "video" ? [{ video_path: p.video_path }] : [p.lesson];
    const vids = lessons.map((l) => l?.video_path).filter(Boolean);
    // the opening preview and the clips of a course live in the public previews bucket
    const previews = row.kind === "course" ? [p.course?.preview_path, ...(p.showcase || []).map((x) => x.video_path)].filter(Boolean) : [];
    if (previews.length) await supabase.storage.from("academy-previews").remove(previews);
    const pdfs = lessons.map((l) => l?.pdf_path).filter(Boolean).concat((p.course_files || []).map((f) => f.file_path).filter(Boolean));
    if (vids.length) await supabase.storage.from("academy-videos").remove(vids);
    if (pdfs.length) await supabase.storage.from("academy-files").remove(pdfs);
  }
  const { error } = await supabase.from("academy_trash").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
