export const naira = (n) => "₦" + Number(n || 0).toLocaleString("en-NG");

export const fmtDate = (iso) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

// Lifetime access is stored as a very long access period (36,500 days).
export const LIFETIME_DAYS = 36500;
export const isLifetime = (iso) => new Date(iso).getTime() - Date.now() > 3650 * 86400000;

export const daysLeft = (iso) => Math.max(0, Math.ceil((new Date(iso) - Date.now()) / 86400000));

export function fmtDuration(seconds) {
  const s = Math.max(0, Math.floor(seconds || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function fmtTotal(seconds) {
  if ((seconds || 0) < 60) return `${Math.round(seconds || 0)}s`;
  const m = Math.round(seconds / 60);
  if (m < 60) return `${m}min`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}min`;
}

export const safeName = (name) => name.replace(/[^a-zA-Z0-9._-]/g, "_");

export const slugify = (text) =>
  text.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

export function thumbUrl(supabase, path) {
  if (!path) return null;
  return supabase.storage.from("academy-thumbs").getPublicUrl(path).data.publicUrl;
}

/** Longest lesson video the academy accepts, in seconds. */
export const MAX_VIDEO_MINUTES = 30;
export const MAX_VIDEO_SECONDS = MAX_VIDEO_MINUTES * 60 + 30; // a little tolerance for encoder rounding

/** Large files go up in 6 MB pieces that resume after a dropped connection (Supabase resumable upload). */
async function resumableUpload(session, bucket, path, file, onProgress) {
  const tus = await import("tus-js-client");
  const ref = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname.split(".")[0];
  return new Promise((resolve, reject) => {
    const upload = new tus.Upload(file, {
      endpoint: `https://${ref}.storage.supabase.co/storage/v1/upload/resumable`,
      retryDelays: [0, 2000, 5000, 10000, 20000],
      headers: { authorization: `Bearer ${session.access_token}`, apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, "x-upsert": "true" },
      uploadDataDuringCreation: true,
      removeFingerprintOnSuccess: true,
      metadata: { bucketName: bucket, objectName: path, contentType: file.type || "application/octet-stream", cacheControl: "3600" },
      chunkSize: 6 * 1024 * 1024,
      onError: (err) => {
        const body = err?.originalResponse?.getBody?.() || "";
        let msg = err?.message || "Upload failed";
        try { msg = JSON.parse(body).message || msg; } catch {}
        if (/maximum allowed size|exceeded the maximum|413/i.test(`${body} ${msg}`)) msg = "This file is larger than your Supabase plan allows. Upgrade the plan or raise the file size limit in Storage settings";
        reject(new Error(msg));
      },
      onProgress: (sent, total) => onProgress?.(sent / total),
      onSuccess: () => resolve()
    });
    upload.findPreviousUploads().then((prev) => { if (prev.length) upload.resumeFromPreviousUpload(prev[0]); upload.start(); });
  });
}

/** Upload with a progress callback (supabase-js uploads have none). */
export async function uploadWithProgress(supabase, bucket, path, file, onProgress) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("You are signed out. Please sign in again.");
  if (file.size > 6 * 1024 * 1024) return resumableUpload(session, bucket, path, file, onProgress);
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const encoded = path.split("/").map(encodeURIComponent).join("/");
    xhr.open("POST", `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/${bucket}/${encoded}`);
    xhr.setRequestHeader("Authorization", `Bearer ${session.access_token}`);
    xhr.setRequestHeader("apikey", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
    xhr.setRequestHeader("x-upsert", "true");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    xhr.onload = () => {
      if (xhr.status < 300) return resolve();
      let msg = "Upload failed";
      try { msg = JSON.parse(xhr.responseText).message || msg; } catch {}
      reject(new Error(msg));
    };
    xhr.onerror = () => reject(new Error("Network error during upload"));
    const form = new FormData();
    form.append("cacheControl", "3600");
    form.append("", file);
    xhr.send(form);
  });
}

/**
 * Will this video start quickly and play smoothly on the web?
 * An MP4 whose index sits at the END of the file (no "fast start") has to be downloaded almost completely before it can play,
 * which looks like a hang. Very high data rates also stutter on phones. Returns a short plain-English warning, or "".
 */
export async function webPlaybackWarning(file, durationSeconds) {
  const notes = [];
  try {
    if (/\.(mp4|m4v|mov)$/i.test(file.name) || /mp4|quicktime/.test(file.type)) {
      let pos = 0; let sawMdat = false; let faststart = null;
      for (let i = 0; i < 16 && pos < file.size; i++) {
        const buf = await file.slice(pos, pos + 16).arrayBuffer();
        if (buf.byteLength < 8) break;
        const dv = new DataView(buf);
        let size = dv.getUint32(0);
        const type = String.fromCharCode(...new Uint8Array(buf, 4, 4));
        if (size === 1 && buf.byteLength >= 16) size = Number(dv.getBigUint64(8));
        if (size === 0) size = file.size - pos;
        if (type === "moov") { faststart = !sawMdat; break; }
        if (type === "mdat") sawMdat = true;
        if (size < 8) break;
        pos += size;
      }
      if (faststart === false) notes.push("It isn't web-optimized, so it can hang before it starts. Export again with “Web Optimized” ticked (HandBrake) or add -movflags +faststart (ffmpeg)");
    }
  } catch { /* an unreadable header is not a reason to block an upload */ }
  const mbps = durationSeconds ? (file.size * 8) / durationSeconds / 1e6 : 0;
  if (mbps > 4) notes.push(`It is very high quality (${mbps.toFixed(1)} Mbps) and may stutter on phones. 720p at about 1.5 Mbps is plenty`);
  return notes.join(". ");
}

/** Read a video's length and picture size in the browser, before it is uploaded. */
export function readVideoInfo(file) {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    const done = (info) => { URL.revokeObjectURL(v.src); resolve(info); };
    v.onloadedmetadata = () => done({ duration: Number.isFinite(v.duration) ? Math.round(v.duration) : 0, width: v.videoWidth || 0, height: v.videoHeight || 0 });
    v.onerror = () => done({ duration: 0, width: 0, height: 0, unreadable: true });
    v.src = URL.createObjectURL(file);
  });
}

/** Read a video file's length in seconds in the browser. */
export function readVideoDuration(file) {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => {
      URL.revokeObjectURL(v.src);
      resolve(Number.isFinite(v.duration) ? Math.round(v.duration) : 0);
    };
    v.onerror = () => resolve(0);
    v.src = URL.createObjectURL(file);
  });
}

export async function downloadPrivate(supabase, bucket, path, filename) {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 120, { download: filename });
  if (error) throw new Error(error.message);
  const a = document.createElement("a");
  a.href = data.signedUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

// Images used until a course has its own thumbnail uploaded.
export const FALLBACK_THUMBS = {
  "ai-movie-starter": "https://images.unsplash.com/photo-1485846234645-a62644f84728?w=800",
  "ai-video-mastery": "https://images.unsplash.com/photo-1440404653325-ab127d49abc1?w=800",
  "complete-ai-video-bundle": "https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=800",
  "ai-video-discovery": "/courses/ai-video-discovery.jpg"
};

/** "jephthah akpan" -> "Jephthah Akpan". Only upper-cases the first letter of each word, so "McDonald" stays as typed. */
export const titleCase = (name) =>
  String(name || "").trim().replace(/\s+/g, " ").split(" ").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");


/** Crop the middle square of a picture and shrink it to 256x256 JPEG, so profile photos are small and always round-friendly. */
export function squareAvatar(file, size = 256) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const side = Math.min(img.width, img.height);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
      URL.revokeObjectURL(url);
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not read that picture."))), "image/jpeg", 0.88);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("That file isn't a picture we can read. Use a JPG, PNG or WebP.")); };
    img.src = url;
  });
}

/**
 * Group a course's lessons by module for display.
 * Returns [{ module, lessons: [{ lesson, index }] }]. `index` is the lesson's place in the full lesson list, so callers can keep using it.
 * Lessons with no module (every lesson today) all land in one group with module = null, so existing courses look exactly as before.
 */
export function groupByModule(modules, lessons) {
  const mods = [...(modules || [])].sort((a, b) => (a.position - b.position) || String(a.created_at || "").localeCompare(String(b.created_at || "")));
  const known = new Set(mods.map((m) => m.id));
  const groups = mods.map((m) => ({ module: m, lessons: [] }));
  const byId = new Map(groups.map((g) => [g.module.id, g]));
  const loose = { module: null, lessons: [] };
  (lessons || []).forEach((lesson, index) => {
    const g = lesson.module_id && known.has(lesson.module_id) ? byId.get(lesson.module_id) : loose;
    g.lessons.push({ lesson, index });
  });
  const out = groups.filter((g) => g.lessons.length);
  if (loose.lessons.length) out.unshift(loose);
  return out;
}

/** "3. Title", unless the title already starts with its own number such as "1.3 Turn your image into video". */
export const numberedTitle = (index, title) => (/^\d+(\.\d+)*[.)]?\s/.test(String(title || "")) ? title : `${index + 1}. ${title}`);

/** Read WebVTT text into cues: [{ start, end, text }] (times in seconds). Ignores the header, notes and cue ids. */
export function parseVtt(vtt) {
  const toSec = (t) => { const p = t.trim().replace(",", ".").split(":").map(Number); return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1]; };
  const cues = [];
  String(vtt || "").replace(/\r/g, "").split(/\n{2,}/).forEach((block) => {
    const lines = block.split("\n").filter(Boolean);
    const i = lines.findIndex((l) => l.includes("-->"));
    if (i < 0) return;
    const [a, b] = lines[i].split("-->");
    const text = lines.slice(i + 1).join(" ").replace(/<[^>]+>/g, "").trim();
    if (text) cues.push({ start: toSec(a), end: toSec(b.trim().split(/\s+/)[0]), text });
  });
  return cues;
}

/**
 * A readable transcript made from captions. Cues are joined back into sentences, and the sentences are grouped
 * into short paragraphs: a new paragraph starts after about three sentences, or wherever the speaker pauses for over a second.
 */
export function transcriptFromVtt(vtt) {
  const cues = parseVtt(vtt);
  const sentences = []; // { text, start, end }
  cues.forEach((c) => {
    const open = sentences.length && !/[.?!:]["')\]]?$/.test(sentences[sentences.length - 1].text);
    if (open) { const l = sentences[sentences.length - 1]; l.text += " " + c.text; l.end = c.end; }
    else sentences.push({ text: c.text, start: c.start, end: c.end });
  });
  const paras = []; let cur = []; let last = null;
  sentences.forEach((x) => {
    if (cur.length && ((last !== null && x.start - last > 1) || cur.length >= 3)) { paras.push(cur.join(" ")); cur = []; }
    cur.push(x.text); last = x.end;
  });
  if (cur.length) paras.push(cur.join(" "));
  return paras.join("\n\n");
}

/** A temporary address for caption text, so the video's CC button can load it (call URL.revokeObjectURL when done). */
export const vttBlobUrl = (vtt) => URL.createObjectURL(new Blob([vtt], { type: "text/vtt" }));

/** What a plan or course gives, in words: one wording used everywhere. */
export function planTerms(p) {
  if (!p) return "";
  if (p.access_days >= LIFETIME_DAYS) return "Lifetime access";
  if (p.video_days) return `${p.video_days} days of video · ${p.access_days} days of PDF and downloads`;
  if (p.viewing_days) return `${p.viewing_days} viewing days · within ${p.access_days} days`;
  return `${p.access_days}-day access`;
}

/** The access badge for a course the student owns. */
export function accessText(a) {
  if (!a) return "";
  if (a.lifetime) return "Lifetime access";
  if (a.gift) return "Full access (gift)";
  if (a.reason === "video_ended") return `Video ended ${fmtDate(a.videoExpiresAt)} · PDF and downloads until ${fmtDate(a.expiresAt)}`;
  if (!a.active) return a.reason === "used" ? `All ${a.viewing?.allowed ?? ""} viewing days used` : `Access ended ${fmtDate(a.expiresAt)}`;
  if (a.videoExpiresAt) return `Video until ${fmtDate(a.videoExpiresAt)} · PDF and downloads until ${fmtDate(a.expiresAt)}`;
  if (a.viewing) return `${a.viewing.used} of ${a.viewing.allowed} viewing days used · window ends ${fmtDate(a.expiresAt)}`;
  return `Access until ${fmtDate(a.expiresAt)} · ${daysLeft(a.expiresAt)} day${daysLeft(a.expiresAt) === 1 ? "" : "s"} left`;
}
