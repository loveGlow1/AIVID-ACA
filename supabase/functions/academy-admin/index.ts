// Admin-only: gift access to anyone by email. Creates the account (with a temporary password) if needed.
//   POST /gift { email, name?, kind: "course"|"package", id }  (Authorization: Bearer <admin's session token>)
//   -> { email, created, temp_password?, plan, items:[{title,expires_at}] }
import { createClient } from "npm:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
class HttpError extends Error { constructor(public status: number, m: string) { super(m); } }

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789"; // no look-alike characters
function tempPassword(len = 12) {
  const out: string[] = []; const max = 256 - (256 % ALPHA.length);
  while (out.length < len) for (const b of crypto.getRandomValues(new Uint8Array(len * 2))) { if (b < max && out.length < len) out.push(ALPHA[b % ALPHA.length]); }
  return out.join("");
}

async function gift(req: Request) {
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer /, "");
  const { data: who } = token ? await sb.auth.getUser(token) : { data: { user: null } };
  if (!who.user) throw new HttpError(401, "Sign in again.");
  const { data: adm } = await sb.from("academy_admins").select("user_id").eq("user_id", who.user.id).maybeSingle();
  if (!adm) throw new HttpError(403, "Not allowed.");

  const { email, name, kind, id } = await req.json().catch(() => ({}));
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!EMAIL.test(cleanEmail) || cleanEmail.length > 200) throw new HttpError(400, "Enter a valid email address.");
  if (!["course", "package"].includes(kind) || !UUID.test(String(id))) throw new HttpError(400, "Choose a course or plan to gift.");
  const table = kind === "course" ? "academy_courses" : "academy_packages";
  const { data: item } = await sb.from(table).select("id, title").eq("id", id).maybeSingle();
  if (!item) throw new HttpError(404, "That course or plan doesn't exist.");

  let created = false; let password: string | undefined;
  let { data: userId } = await sb.rpc("academy_find_user", { p_email: cleanEmail });
  const fullName = String(name || "").trim().slice(0, 100) || cleanEmail.split("@")[0];
  if (!userId) {
    const { error: aErr } = await sb.rpc("academy_allow_signup", { p_email: cleanEmail });
    if (aErr) throw new HttpError(500, "Could not create the account.");
    password = tempPassword();
    const { data, error } = await sb.auth.admin.createUser({
      email: cleanEmail, password, email_confirm: true,
      user_metadata: { full_name: fullName, temp_password: true }, app_metadata: { academy_paid: true, gifted: true }
    });
    if (error || !data.user) throw new HttpError(500, "Could not create the account: " + (error?.message || "unknown"));
    userId = data.user.id; created = true;
  }

  // recorded as a free (₦0) order so it shows in Orders and follows the plan's normal terms
  const reference = `aa_gift_${Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("")}`;
  const { error: oErr } = await sb.from("academy_orders").insert({
    reference, email: cleanEmail, full_name: fullName, kind,
    course_id: kind === "course" ? id : null, package_id: kind === "package" ? id : null, amount_ngn: 0
  });
  if (oErr) throw new HttpError(500, "Could not record the gift: " + oErr.message);
  const { error: fErr } = await sb.rpc("academy_fulfil_order", { p_reference: reference, p_user: userId, p_new_user: created });
  if (fErr) throw new HttpError(500, "Could not unlock the courses: " + fErr.message);
  const { data: order } = await sb.from("academy_orders").select("id").eq("reference", reference).single();
  await sb.from("academy_orders").update({ confirmation_sent_at: new Date().toISOString() }).eq("id", order!.id); // no payment receipt for gifts
  const { data: buys } = await sb.from("academy_purchases").select("expires_at, academy_courses(title)").eq("order_id", order!.id);
  return json({
    email: cleanEmail, created, temp_password: password, plan: item.title,
    items: (buys || []).map((b: any) => ({ title: b.academy_courses?.title, expires_at: b.expires_at }))
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const route = new URL(req.url).pathname.split("/").filter(Boolean).pop();
    if (route === "gift") return await gift(req);
    return json({ error: "Not found" }, 404);
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error(e); return json({ error: "Something went wrong." }, 500);
  }
});
