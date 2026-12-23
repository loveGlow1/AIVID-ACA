// Learn Stark AI Video Academy payments: checkout, Paystack webhook, and post-payment claim.
// Routes (all under /functions/v1/academy-pay):
//   POST /checkout  { email, name, kind: "course"|"package", id }  -> { authorization_url, reference }
//   POST /webhook   (Paystack, HMAC-SHA512 signed)                 -> fulfils the order
//   POST /claim     { reference }                                   -> verifies payment, returns a one-time login
// Secrets: PAYSTACK_SECRET_KEY (required); SITE_URL (optional, defaults to https://aivid-aca.vercel.app).
// Confirmation email (optional, skipped until set): RESEND_API_KEY, MAIL_FROM ("Name <no-reply@your-domain>"), SUPPORT_EMAIL, ADMIN_ALERT_EMAIL.
import { createClient } from "npm:@supabase/supabase-js@2";
import { buildConfirmation, buildAdminAlert, sendMail } from "./confirmation.ts";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false }
});

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

class HttpError extends Error {
  constructor(public status: number, message: string, public code?: string) { super(message); }
}

const randomHex = (bytes: number) =>
  Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, "0")).join("");

async function paystack(path: string, init: RequestInit = {}) {
  const key = Deno.env.get("PAYSTACK_SECRET_KEY");
  if (!key) throw new HttpError(503, "Payments are not set up yet.");
  const res = await fetch(`https://api.paystack.co${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(init.headers || {}) }
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.status) throw new HttpError(502, body.message || "Paystack request failed");
  return body.data;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function checkout(req: Request) {
  const { email, name, kind, id } = await req.json().catch(() => ({}));

  // A signed-in customer (renewing or buying more) always buys as themselves.
  let signedIn: { email: string; name: string } | null = null;
  const auth = req.headers.get("Authorization") || "";
  if (auth.startsWith("Bearer ")) {
    const { data } = await sb.auth.getUser(auth.slice(7));
    if (data.user?.email) {
      signedIn = { email: data.user.email.toLowerCase(), name: String(data.user.user_metadata?.full_name || data.user.email.split("@")[0]) };
    }
  }

  const cleanEmail = signedIn ? signedIn.email : String(email || "").trim().toLowerCase();
  const cleanName = (signedIn ? signedIn.name : String(name || "").trim()).slice(0, 100);
  if (!EMAIL.test(cleanEmail) || cleanEmail.length > 200) throw new HttpError(400, "Enter a valid email address.");
  if (cleanName.length < 2) throw new HttpError(400, "Enter your full name.");

  // One account per email. A visitor who is not signed in cannot buy with an email that already has an account.
  if (!signedIn) {
    const { data: existing } = await sb.rpc("academy_find_user", { p_email: cleanEmail });
    if (existing) {
      throw new HttpError(409, "This email already has an account. Please sign in to renew or buy more courses.", "existing_user");
    }
  }
  if (!["course", "package", "renewal"].includes(kind) || !UUID.test(String(id))) throw new HttpError(400, "Choose something to buy.");

  // Renewing the video of a course whose video window ended while the month of PDF and downloads is still open.
  if (kind === "renewal") {
    if (!signedIn) throw new HttpError(401, "Sign in to renew your video access.", "sign_in");
    const { data: uid } = await sb.rpc("academy_find_user", { p_email: cleanEmail });
    const { data: course } = await sb.from("academy_courses").select("id, title, published, renewal_price_ngn").eq("id", id).maybeSingle();
    if (!uid || !course || !course.published || !course.renewal_price_ngn) throw new HttpError(404, "That can't be renewed.");
    const nowIso = new Date().toISOString();
    const r = await sb.from("academy_purchases").select("id", { count: "exact", head: true })
      .eq("user_id", uid).eq("course_id", id).not("video_expires_at", "is", null).lte("video_expires_at", nowIso).gt("expires_at", nowIso);
    if ((r.count ?? 0) === 0) throw new HttpError(409, "Your video access is still open, or your month has ended. If it has ended, buy the course again.");
    const site = (Deno.env.get("SITE_URL") || "https://aivid-aca.vercel.app").replace(/\/$/, "");
    const reference = `aa_${randomHex(16)}`;
    const { error } = await sb.from("academy_orders").insert({ reference, email: cleanEmail, full_name: cleanName, kind: "renewal", course_id: id, package_id: null, amount_ngn: course.renewal_price_ngn });
    if (error) throw new HttpError(500, "Could not start checkout.");
    const init = await paystack("/transaction/initialize", {
      method: "POST",
      body: JSON.stringify({ email: cleanEmail, amount: course.renewal_price_ngn * 100, currency: "NGN", reference, callback_url: `${site}/welcome`, metadata: { kind, item_id: id, item_title: course.title, full_name: cleanName } })
    });
    return json({ authorization_url: init.authorization_url, reference });
  }

  // price always comes from the database, never from the browser
  const table = kind === "course" ? "academy_courses" : "academy_packages";
  const cols = kind === "package" ? "id, title, price_ngn, published, scope" : "id, title, price_ngn, published, delivery";
  const { data: item } = await sb.from(table).select(cols).eq("id", id).maybeSingle();
  if (!item || !item.published) throw new HttpError(404, "That item isn't available.");

  // never sell something with no real video behind it (for example a new or emptied course)
  if (kind === "package") {
    const { data: ready } = await sb.rpc("academy_ready_packages");
    if (!(ready || []).includes(id)) throw new HttpError(409, "This plan isn't available right now. Please check back soon.");
  } else if (item.delivery !== "live") {
    // a live-class course is taught by a person, so it does not need a recorded video to be on sale
    const r = await sb.from("academy_lessons").select("id", { count: "exact", head: true }).eq("course_id", id).not("video_path", "is", null);
    if ((r.count ?? 0) === 0) throw new HttpError(409, "This course isn't available right now. Please check back soon.");
  }

  const site = (Deno.env.get("SITE_URL") || "https://aivid-aca.vercel.app").replace(/\/$/, "");

  const reference = `aa_${randomHex(16)}`;
  const { error } = await sb.from("academy_orders").insert({
    reference, email: cleanEmail, full_name: cleanName, kind,
    course_id: kind === "course" ? id : null,
    package_id: kind === "package" ? id : null,
    amount_ngn: item.price_ngn
  });
  if (error) throw new HttpError(500, "Could not start checkout.");

  const init = await paystack("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({
      email: cleanEmail,
      amount: item.price_ngn * 100, // kobo
      currency: "NGN",
      reference,
      callback_url: `${site}/welcome`,
      metadata: { kind, item_id: id, item_title: item.title, full_name: cleanName }
    })
  });
  return json({ authorization_url: init.authorization_url, reference });
}

// Verify with Paystack, create the account if needed, and grant access. Safe to call repeatedly.
async function fulfil(reference: string) {
  const { data: order } = await sb.from("academy_orders").select("*").eq("reference", reference).maybeSingle();
  if (!order) throw new HttpError(404, "We couldn't find that order.");
  if (order.status === "paid") return order;

  const tx = await paystack(`/transaction/verify/${encodeURIComponent(reference)}`);
  if (tx.status !== "success") throw new HttpError(402, "Payment has not been completed.");
  if (tx.amount !== order.amount_ngn * 100 || tx.currency !== "NGN") {
    await sb.from("academy_orders").update({ status: "failed" }).eq("id", order.id);
    throw new HttpError(409, "Payment amount did not match the order.");
  }

  let created = false;
  let { data: userId } = await sb.rpc("academy_find_user", { p_email: order.email });
  if (!userId) {
    // the database only accepts a new account for an email we have just verified a payment for
    const { error: allowErr } = await sb.rpc("academy_allow_signup", { p_email: order.email });
    if (allowErr) throw new HttpError(500, "Could not create your account.");
    const { data, error } = await sb.auth.admin.createUser({
      email: order.email,
      email_confirm: true,
      user_metadata: { full_name: order.full_name },
      app_metadata: { academy_paid: true }
    });
    if (error || !data.user) {
      // a parallel request may have created it a moment ago
      const again = await sb.rpc("academy_find_user", { p_email: order.email });
      userId = again.data;
      if (!userId) throw new HttpError(500, "Could not create your account.");
    } else {
      userId = data.user.id;
      created = true;
    }
  }

  const { error: fErr } = await sb.rpc("academy_fulfil_order", { p_reference: reference, p_user: userId, p_new_user: created });
  if (fErr) throw new HttpError(500, "Could not unlock your courses.");
  const { data: fresh } = await sb.from("academy_orders").select("*").eq("reference", reference).single();
  // the receipt email can never hold up or break a payment
  await sendConfirmation(fresh).catch((e) => console.error("confirmation email failed", e));
  return fresh;
}

// Emails the buyer a receipt and a welcome the first time an order is fulfilled (and tells the owner about the sale).
async function sendConfirmation(order: any) {
  if (order.kind === "renewal") return; // a video renewal has no new courses to list; the receipt comes from Paystack
  const env = { apiKey: Deno.env.get("RESEND_API_KEY"), from: Deno.env.get("MAIL_FROM"), replyTo: Deno.env.get("SUPPORT_EMAIL") || "support@quickstark.tech" };
  if (!env.apiKey || !env.from) return; // email is not set up yet: payments carry on as normal
  // claim the right to send, so a retry or a second webhook never sends it twice
  const { data: won } = await sb.from("academy_orders").update({ confirmation_sent_at: new Date().toISOString() })
    .eq("id", order.id).is("confirmation_sent_at", null).select("id").maybeSingle();
  if (!won) return;

  const { data: buys } = await sb.from("academy_purchases").select("expires_at, viewing_days_allowed, academy_courses(title)").eq("order_id", order.id);
  let planTitle = "Course";
  if (order.kind === "package") {
    const { data: pk } = await sb.from("academy_packages").select("title").eq("id", order.package_id).maybeSingle();
    planTitle = pk?.title || "Plan";
  } else if (buys?.[0]) planTitle = buys[0].academy_courses?.title || "Course";
  const sale = {
    name: order.full_name || "", email: order.email, reference: order.reference, planTitle, amountNgn: order.amount_ngn,
    paidAt: order.paid_at || new Date().toISOString(),
    items: (buys || []).map((b: any) => ({ title: b.academy_courses?.title || "Course", expires_at: b.expires_at, viewing_days_allowed: b.viewing_days_allowed })),
    site: (Deno.env.get("SITE_URL") || "https://aivid-aca.vercel.app").replace(/\/$/, ""),
    supportEmail: env.replyTo
  };
  const sent = await sendMail(buildConfirmation(sale), env);
  if (!sent.ok) {
    await sb.from("academy_orders").update({ confirmation_sent_at: null }).eq("id", order.id); // allow a later retry
    console.error("confirmation email not sent:", sent.error);
    return;
  }
  const alertTo = Deno.env.get("ADMIN_ALERT_EMAIL");
  if (alertTo) await sendMail(buildAdminAlert(sale, alertTo), env);
}

async function hmacSha512Hex(secret: string, body: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-512" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function webhook(req: Request) {
  const secret = Deno.env.get("PAYSTACK_SECRET_KEY");
  if (!secret) throw new HttpError(503, "Payments are not set up yet.");
  const raw = await req.text();
  const expected = await hmacSha512Hex(secret, raw);
  const got = req.headers.get("x-paystack-signature") || "";
  if (got.length !== expected.length || got !== expected) throw new HttpError(401, "Bad signature");

  const event = JSON.parse(raw);
  if (event.event === "charge.success" && event.data?.reference) {
    await fulfil(String(event.data.reference));
  }
  return json({ ok: true });
}

async function claim(req: Request) {
  const { reference } = await req.json().catch(() => ({}));
  if (typeof reference !== "string" || !reference.startsWith("aa_")) throw new HttpError(400, "Missing payment reference.");

  const order = await fulfil(reference);

  // Existing customers keep their own password: never hand out a login for a known email.
  if (!order.created_account) return json({ status: "existing", email: order.email });
  if (order.claimed_at) return json({ status: "claimed", email: order.email });
  if (Date.now() - new Date(order.paid_at).getTime() > 30 * 60 * 1000) return json({ status: "expired", email: order.email });

  // one-time: only the first caller gets the login
  const { data: won } = await sb.from("academy_orders")
    .update({ claimed_at: new Date().toISOString() })
    .eq("id", order.id).is("claimed_at", null).select("id").maybeSingle();
  if (!won) return json({ status: "claimed", email: order.email });

  const { data: link, error } = await sb.auth.admin.generateLink({ type: "magiclink", email: order.email });
  if (error || !link?.properties?.hashed_token) {
    await sb.from("academy_orders").update({ claimed_at: null }).eq("id", order.id);
    throw new HttpError(500, "Could not sign you in. Please use the sign in page.");
  }
  return json({ status: "ready", email: order.email, token_hash: link.properties.hashed_token });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const route = new URL(req.url).pathname.split("/").filter(Boolean).pop();
    if (route === "checkout") return await checkout(req);
    if (route === "webhook") return await webhook(req);
    if (route === "claim") return await claim(req);
    return json({ error: "Not found" }, 404);
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message, code: e.code }, e.status);
    console.error(e);
    return json({ error: "Something went wrong." }, 500);
  }
});
