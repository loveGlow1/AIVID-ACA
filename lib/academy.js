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

/** Upload with a progress callback (supabase-js uploads have none). */
export async function uploadWithProgress(supabase, bucket, path, file, onProgress) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("You are signed out. Please sign in again.");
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
