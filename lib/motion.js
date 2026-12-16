// Looping motion clips made from the thumbnails (public/motion/<name>.webm and .mp4).
// A thumbnail with no clip (for example one an admin uploads) still moves with a slow camera drift in CSS.
const BY_PHOTO = {
  "1485846234645-a62644f84728": { wide: "clapper-wide", tall: "clapper-tall" },
  "1440404653325-ab127d49abc1": { wide: "reels-wide" },
  "1519608487953-e999c86e7455": { wide: "neon-wide", tall: "neon-tall" },
  "1478720568477-152d9b164e26": { tall: "film-tall" },
  "1531746020798-e6953c6e8e04": { tall: "portrait-tall" },
  "1574717024653-61fd2cf4d44d": { tall: "editing-tall" },
  "1492144534655-ae79c964c9d7": { tall: "cars-tall" }
};

export function clipFor(src, shape = "wide") {
  if (!src) return null;
  if (src.includes("ai-video-discovery")) return shape === "wide" ? "/motion/discovery-wide" : null;
  const m = /photo-(\d+-[a-f0-9]+)/.exec(src);
  const name = m && BY_PHOTO[m[1]]?.[shape];
  return name ? `/motion/${name}` : null;
}
