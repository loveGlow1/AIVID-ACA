// Live classes (Zoom and Telegram) while a course's recorded lessons are being prepared.
// Set the links in Vercel when they exist: NEXT_PUBLIC_TELEGRAM_URL (a t.me group or channel link) and NEXT_PUBLIC_ZOOM_URL (a meeting link).
// A button only appears once its link is set. Only students who have bought the course ever see these links.
export const TELEGRAM_URL = process.env.NEXT_PUBLIC_TELEGRAM_URL || "";
export const ZOOM_URL = process.env.NEXT_PUBLIC_ZOOM_URL || "";
