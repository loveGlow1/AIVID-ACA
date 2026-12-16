import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  let next = searchParams.get("next") ?? "/dashboard";
  if (!next.startsWith("/") || next.startsWith("//")) next = "/dashboard"; // no open redirects

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const res = NextResponse.redirect(`${origin}${next}`);
      if (searchParams.get("flow") === "recovery") {
        res.cookies.set("aa_recovery", "1", { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: 900 });
      }
      return res;
    }
  }
  return NextResponse.redirect(`${origin}/login?error=auth`);
}
