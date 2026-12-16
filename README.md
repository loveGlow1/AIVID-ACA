# Learn Stark AI Video Academy

Premium black + neon-green one-page site for an AI video course platform. Next.js (App Router).

```bash
npm install
npm run dev
```

- Landing page: http://localhost:3000/
- Student dashboard: http://localhost:3000/dashboard

Demo data only: courses, prices, testimonial, progress, the video player and download buttons are placeholders — not proof of payment or access.

## Still required before production

1. Supabase authentication and database
2. Real student registration and login
3. Paystack payments and verified webhooks (Next.js route handlers)
4. Real purchasing and server-side access control
5. Secure MP4 streaming and PDF downloads (signed URLs)
6. Admin dashboard for uploading tutorials and managing pricing

## Auth (Supabase)

Sign up / sign in (email + password and Google) with `/dashboard` gated by middleware.

1. Create `.env.local` from `.env.example` with your Supabase project URL and anon/publishable key (also add them in Vercel → Settings → Environment Variables).
2. Supabase → Authentication → URL Configuration: set Site URL to your deployed URL and add `<site>/auth/callback` (and `http://localhost:3000/auth/callback`) to Redirect URLs.
3. For Google: Authentication → Providers → Google, add your OAuth client ID and secret.
4. Decide whether "Confirm email" stays on (new users must click the emailed link before signing in).

Until the env vars are set, `/dashboard` stays locked and the forms show "Authentication is not configured yet."

## Courses, videos and 31-day access

- Tables (Supabase, all `academy_*`): `courses`, `lessons`, `purchases`, `progress`, `reviews`, `admins`. Row-level security is on for all of them.
- Videos and PDFs live in **private** storage buckets (`academy-videos`, `academy-files`). A student can only get a signed URL while they have a purchase with `expires_at` in the future. Buying again adds a new purchase row (new 31 days). This is enforced by the database, not just the UI.
- `/admin` (admins only): create courses, upload lessons (video + optional PDF), publish, and grant access to a student by email.
- Payments are not connected yet. Until Paystack is wired in, grant access from `/admin`. Paystack's webhook should insert a row into `academy_purchases` with `expires_at = now() + access_days`.
- Supabase Free limits each upload to 50 MB. Real tutorials need the Pro plan (or an external video host).

## Pay first, then the account (Paystack)

1. Visitor picks a course or package -> `/checkout` (name + email) -> Paystack.
2. After payment Paystack redirects to `/welcome`. The `academy-pay` Supabase Edge Function (`supabase/functions/academy-pay`) verifies the payment with Paystack, creates the account, grants the purchases and signs the buyer in. They then set a password.
3. A Paystack webhook (`.../functions/v1/academy-pay/webhook`) does the same in case the buyer closes the tab.
4. One account per email (case, `+tags` and gmail dots are ignored). A visitor using an email that already has an account is told to sign in. Returning customers renew from `/checkout` while signed in.
5. No payment, no account: a database trigger on `auth.users` rejects any account not created by the payment function.

Edge Function secrets (Supabase -> Edge Functions -> Secrets): `PAYSTACK_SECRET_KEY`, `SITE_URL` (e.g. `https://aivid-aca.vercel.app`).
Paystack dashboard -> Settings -> API Keys & Webhooks: set the webhook URL to `https://<project-ref>.supabase.co/functions/v1/academy-pay/webhook`.
Optional: `NEXT_PUBLIC_SUPPORT_EMAIL` (address behind every "Contact support" link; defaults to support@quickstark.tech).
