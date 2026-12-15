# AI Video Academy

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
