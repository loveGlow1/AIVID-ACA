// Offline copies of lesson videos, kept in the student's own browser (IndexedDB).
// A copy is only ever made while the student has access (the signed URL comes from the private bucket),
// and it is removed again when their access window ends.
// The signed-in student, remembered on this device, so the dashboard can still open when the sign-in cannot be refreshed
// (a sign-in lasts about an hour, and renewing it needs a connection).
export const rememberUser = (u) => {
  try { localStorage.setItem("aa_user", JSON.stringify({ id: u.id, email: u.email, user_metadata: { full_name: u.user_metadata?.full_name, avatar_url: u.user_metadata?.avatar_url, avatar_path: u.user_metadata?.avatar_path } })); } catch {}
};
export const rememberedUser = () => { try { const u = JSON.parse(localStorage.getItem("aa_user") || "null"); return u?.id ? u : null; } catch { return null; } };
export const forgetUser = () => { try { localStorage.removeItem("aa_user"); } catch {} };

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

/**
 * Read a download into one Blob without holding it all in memory as loose chunks:
 * small pieces are merged into ~1 MB parts, and the browser is free to keep the finished parts on disk.
 */
export async function downloadToBlob(res, type, onProgress, total = 0) {
  const reader = res.body.getReader();
  const parts = [];
  let pending = [], pendingBytes = 0, got = 0;
  const flush = () => { if (pendingBytes) { parts.push(new Blob(pending)); pending = []; pendingBytes = 0; } };
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    pending.push(value); pendingBytes += value.length; got += value.length;
    if (pendingBytes >= 1048576) flush();
    if (total) onProgress?.(Math.min(got / total, 1));
  }
  flush();
  // a connection that dropped part-way must never be kept as if it were the whole lesson
  if (total && got < total) throw new Error("The download was interrupted. Check your connection and try again.");
  return new Blob(parts, { type: type && type.startsWith("video/") ? type : "video/mp4" });
}

/** Is there room on this device? Browsers that cannot say are given the benefit of the doubt. */
async function hasRoom(bytes) {
  try {
    const est = await navigator.storage?.estimate?.();
    if (est?.quota && bytes && est.quota - (est.usage || 0) < bytes * 1.2) return false;
  } catch {}
  return true;
}

/** Download a lesson video (signed URL) with progress, then keep it on this device. */
export async function saveOffline(supabase, { lesson, userId, courseId, expiresAt, content }, onProgress) {
  const { data, error } = await supabase.storage.from("academy-videos").createSignedUrl(lesson.video_path, 3600);
  if (error || !data) throw new Error("You don't have access to this video right now.");
  const res = await fetch(data.signedUrl);
  if (!res.ok || !res.body) throw new Error("The download was interrupted. Check your connection and try again.");
  const total = Number(res.headers.get("content-length")) || lesson.size || 0;
  if (!(await hasRoom(total))) { res.body.cancel?.(); throw new Error("There isn't enough free space on this device to save this lesson. Free some space and try again."); }
  try { navigator.storage?.persist?.(); } catch {} // asks the browser not to clear saved lessons when the phone is short of space
  const blob = await downloadToBlob(res, res.headers.get("content-type"), onProgress, total);
  await tx("readwrite", (s) => s.put({ lessonId: lesson.id, userId, courseId, expiresAt, title: lesson.title, size: blob.size, savedAt: Date.now(), blob, vtt: content?.captions_vtt || "", transcript: content?.transcript || "" }));
  onProgress?.(1);
  return blob.size;
}
