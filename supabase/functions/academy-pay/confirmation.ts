// Purchase confirmation emails for Learn Stark AI Video Academy.
// Pure builders (easy to test) plus one sender that talks to Resend. If no mail settings exist, nothing is sent and payments are unaffected.

export type Item = { title: string; expires_at: string; viewing_days_allowed: number | null };
export type Sale = {
  name: string; email: string; reference: string; planTitle: string; amountNgn: number; paidAt: string; items: Item[];
  site: string; supportEmail: string;
};
export type Mail = { to: string; subject: string; html: string; text: string };

const naira = (n: number) => "₦" + n.toLocaleString("en-NG");
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const dateLong = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });

export function accessLine(i: Item, paidAt: string): string {
  const years = (new Date(i.expires_at).getTime() - new Date(paidAt).getTime()) / (365 * 24 * 3600 * 1000);
  if (years > 50) return "Lifetime access";
  if (i.viewing_days_allowed) return `${i.viewing_days_allowed} viewing days to use any time until ${dateLong(i.expires_at)}`;
  return `Access until ${dateLong(i.expires_at)}`;
}

export function buildConfirmation(s: Sale): Mail {
  const first = (s.name || "there").trim().split(/\s+/)[0];
  const dash = `${s.site}/dashboard`;
  const rows = s.items.map((i) => `
        <tr><td style="padding:10px 0;border-top:1px solid #1f2a22"><strong style="color:#fff">${esc(i.title)}</strong><br><span style="color:#9aa3b2;font-size:13px">${esc(accessLine(i, s.paidAt))}</span></td></tr>`).join("");
  const html = `<!doctype html><html><body style="margin:0;background:#0a0a0a">
<div style="background:#0a0a0a;padding:32px 16px;font-family:Arial,Helvetica,sans-serif">
  <div style="max-width:540px;margin:0 auto;background:#111;border:1px solid #1f2a22;border-radius:16px;padding:30px;color:#e8eaed">
    <img src="${s.site}/logo-411.png" alt="LearnStark.Ai Video Academy" width="200" style="display:block;margin:0 auto 22px">
    <p style="margin:0 0 6px;color:#58E17F;font-size:13px;font-weight:bold;letter-spacing:.06em">PAYMENT RECEIVED</p>
    <h1 style="margin:0 0 12px;color:#fff;font-size:24px;line-height:1.25">You're in, ${esc(first)}. Welcome to Learn Stark AI Video Academy.</h1>
    <p style="margin:0 0 22px;line-height:1.6;color:#b6bdc9">Thank you for your purchase. Your courses are unlocked and ready to watch.</p>
    <p style="text-align:center;margin:0 0 26px"><a href="${dash}" style="background:#58E17F;color:#0A2213;text-decoration:none;font-weight:bold;padding:14px 30px;border-radius:10px;display:inline-block">Go to my courses</a></p>

    <p style="margin:0 0 4px;color:#fff;font-weight:bold">What you got</p>
    <table width="100%" cellpadding="0" cellspacing="0" style="font-size:15px;color:#e8eaed;margin-bottom:22px">${rows}
    </table>

    <p style="margin:0 0 4px;color:#fff;font-weight:bold">Your receipt</p>
    <table width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;color:#b6bdc9;margin-bottom:22px">
      <tr><td style="padding:6px 0">Plan</td><td align="right" style="color:#fff">${esc(s.planTitle)}</td></tr>
      <tr><td style="padding:6px 0">Amount paid</td><td align="right" style="color:#fff">${naira(s.amountNgn)}</td></tr>
      <tr><td style="padding:6px 0">Date</td><td align="right" style="color:#fff">${dateLong(s.paidAt)}</td></tr>
      <tr><td style="padding:6px 0">Payment reference</td><td align="right" style="color:#fff;font-size:12px">${esc(s.reference)}</td></tr>
    </table>

    <p style="margin:0 0 8px;line-height:1.6;color:#b6bdc9;font-size:14px"><strong style="color:#fff">Signing in:</strong> use <strong style="color:#fff">${esc(s.email)}</strong>. If you closed the page before choosing a password, open the sign in page and press “Forgot password?”.</p>
    <p style="margin:0;line-height:1.6;color:#8b93a1;font-size:13px">Questions or a problem with your payment? Reply to this email or write to ${esc(s.supportEmail)}. Our <a href="${s.site}/refunds" style="color:#58E17F">Refund Policy</a> is online.</p>
  </div>
  <p style="text-align:center;font-size:12px;color:#6b7280;margin:16px 0 0">Learn Stark AI Video Academy · LearnStark Technologies Limited</p>
</div></body></html>`;
  const text = [
    `You're in, ${first}. Welcome to Learn Stark AI Video Academy.`,
    "", "Payment received. Your courses are unlocked:", "",
    ...s.items.map((i) => `- ${i.title}: ${accessLine(i, s.paidAt)}`),
    "", `Receipt`, `Plan: ${s.planTitle}`, `Amount paid: ${naira(s.amountNgn)}`, `Date: ${dateLong(s.paidAt)}`, `Payment reference: ${s.reference}`,
    "", `Go to my courses: ${dash}`,
    `Sign in with ${s.email}. If you closed the page before choosing a password, press "Forgot password?" on the sign in page.`,
    "", `Questions? Reply to this email or write to ${s.supportEmail}.`, "Learn Stark AI Video Academy · LearnStark Technologies Limited"
  ].join("\n");
  return { to: s.email, subject: `Payment received: welcome to Learn Stark AI Video Academy`, html, text };
}

/** A short alert for the owner so a sale never goes unnoticed. */
export function buildAdminAlert(s: Sale, to: string): Mail {
  const text = `New sale: ${naira(s.amountNgn)}\nPlan: ${s.planTitle}\nCustomer: ${s.name} <${s.email}>\nReference: ${s.reference}\nPaid: ${dateLong(s.paidAt)}\nUnlocked: ${s.items.map((i) => i.title).join(", ")}`;
  return { to, subject: `New sale ${naira(s.amountNgn)}: ${s.planTitle}`, text, html: `<pre style="font:14px/1.6 Arial,sans-serif;white-space:pre-wrap">${esc(text)}</pre>` };
}

export type MailEnv = { apiKey?: string; from?: string; replyTo?: string; apiUrl?: string };

/** Sends through Resend. Never throws: a mail problem must not break a payment. */
export async function sendMail(mail: Mail, env: MailEnv, doFetch: typeof fetch = fetch): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  if (!env.apiKey || !env.from) return { ok: false, skipped: true };
  try {
    const res = await doFetch(env.apiUrl || "https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.from, to: [mail.to], subject: mail.subject, html: mail.html, text: mail.text, reply_to: env.replyTo })
    });
    if (!res.ok) return { ok: false, error: `mail provider said ${res.status}` };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String((e as Error)?.message || e) };
  }
}
