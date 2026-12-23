import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { isBlockedBot } from "@/lib/bots";

export async function middleware(request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const { pathname } = request.nextUrl;

  // Crawlers, scrapers and command-line tools get nothing (robots.txt and the sitemap stay readable so honest bots can see the rules).
  if (pathname !== "/robots.txt" && pathname !== "/sitemap.xml" && isBlockedBot(request.headers.get("user-agent"))) {
    return new NextResponse("Automated access is not allowed.", { status: 403, headers: { "content-type": "text/plain", "cache-control": "no-store" } });
  }
  const isProtected = pathname.startsWith("/dashboard") || pathname.startsWith("/admin") || pathname.startsWith("/reset-password");
  const isAuthPage = pathname === "/login";
  const isHome = pathname === "/";
  // every other public page needs no login check
  if (!isProtected && !isAuthPage && !isHome) return NextResponse.next();

  // Public home page: anonymous visitors (no session cookie) pass straight through, with no extra lookup.
  if (isHome && !request.cookies.getAll().some((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"))) {
    return NextResponse.next();
  }

  // Auth not configured: keep protected pages locked rather than open.
  if (!url || !key) {
    if (isProtected) {
      const to = request.nextUrl.clone();
      to.pathname = "/login";
      to.search = "";
      return NextResponse.redirect(to);
    }
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      }
    }
  });

  // getUser() validates the session with Supabase (getSession() alone can be spoofed).
  const { data: { user } } = await supabase.auth.getUser();

  if (isProtected && !user) {
    const to = request.nextUrl.clone();
    to.pathname = "/login";
    to.search = `?next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(to);
  }
  // /admin is checked on the server: only a user whose ID is in academy_admins gets the page at all (everyone else sees a 404)
  if (pathname.startsWith("/admin") && user) {
    const { data: admin } = await supabase.from("academy_admins").select("user_id").eq("user_id", user.id).maybeSingle();
    if (!admin) return NextResponse.rewrite(new URL("/not-found", request.url), { status: 404 });
  }
  if ((isAuthPage || isHome) && user) {
    const to = request.nextUrl.clone();
    to.pathname = "/dashboard";
    to.search = "";
    return NextResponse.redirect(to);
  }
  return response;
}

export const config = {
  // every page except Next's static files and images
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.png|sw.js|.*\\.(?:png|jpg|jpeg|webp|svg|gif|ico|woff2?|mp4|vtt)$).*)"]
};
