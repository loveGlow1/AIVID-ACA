// One place for support contact details. Change the address with NEXT_PUBLIC_SUPPORT_EMAIL in Vercel.
export const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@quickstark.tech";

const enc = encodeURIComponent;

/** A link that opens the visitor's mail app with the message already started. */
export function supportMailto({ subject = "Learn Stark AI Video Academy support", body = "" } = {}) {
  return `mailto:${SUPPORT_EMAIL}?subject=${enc(subject)}${body ? `&body=${enc(body)}` : ""}`;
}

/** For visitors without a mail app: the same message in Gmail's compose window. */
export function supportGmail({ subject = "Learn Stark AI Video Academy support", body = "" } = {}) {
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${enc(SUPPORT_EMAIL)}&su=${enc(subject)}${body ? `&body=${enc(body)}` : ""}`;
}
