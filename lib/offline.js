// Offline copies of lesson videos, kept in the student's own browser (IndexedDB).
// A copy is only ever made while the student has access (the signed URL comes from the private bucket),
// and it is removed again when their access window ends.
const DB = "aivid-offline";
const STORE = "videos";

function open() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("Offline saving isn't supported in this browser."));
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "lessonId" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function tx(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const r = fn(t.objectStore(STORE));
    t.oncomplete = () => { db.close(); resolve(r?.result); };
    t.onerror = () => { db.close(); reject(t.error); };
  });
}

export const getOffline = (lessonId) => tx("readonly", (s) => s.get(lessonId)).catch(() => null);
export const removeOffline = (lessonId) => tx("readwrite", (s) => s.delete(lessonId)).catch(() => {});
export const listOffline = () => tx("readonly", (s) => s.getAll()).then((r) => r || []).catch(() => []);

/** Delete copies that belong to another account, or whose access window has closed. */
export async function purgeOffline(userId, expiryByCourse) {
  const all = await listOffline();
  for (const r of all) {
    const exp = expiryByCourse?.[r.courseId];
    if (r.userId !== userId || (exp && new Date(exp).getTime() < Date.now())) await removeOffline(r.lessonId);
  }
}

/** Download a lesson video (signed URL) with progress, then keep it on this device. */
export async function saveOffline(supabase, { lesson, userId, courseId, expiresAt, content }, onProgress) {
  const { data, error } = await supabase.storage.from("academy-videos").createSignedUrl(lesson.video_path, 3600);
  if (error || !data) throw new Error("You don't have access to this video right now.");
  const res = await fetch(data.signedUrl);
  if (!res.ok || !res.body) throw new Error("The download was interrupted. Check your connection and try again.");
  const total = Number(res.headers.get("content-length")) || lesson.size || 0;
  const reader = res.body.getReader();
  const chunks = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    if (total) onProgress?.(Math.min(got / total, 1));
  }
  const blob = new Blob(chunks, { type: res.headers.get("content-type") || "video/mp4" });
  await tx("readwrite", (s) => s.put({ lessonId: lesson.id, userId, courseId, expiresAt, title: lesson.title, size: blob.size, savedAt: Date.now(), blob, vtt: content?.captions_vtt || "", transcript: content?.transcript || "" }));
  onProgress?.(1);
  return blob.size;
}
