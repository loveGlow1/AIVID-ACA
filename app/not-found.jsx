import Link from "next/link";
import Brand from "@/components/Logo";

export const metadata = { title: "Page not found — Learn Stark AI Video Academy" };

export default function NotFound() {
  return (
    <main className="auth-page">
      <div className="auth-glow" />
      <Link href="/" className="brand auth-brand"><Brand /></Link>
      <div className="auth-card" style={{ textAlign: "center" }}>
        <p className="section-label" style={{ margin: 0 }}>ERROR 404</p>
        <h1>This page doesn&apos;t exist</h1>
        <p className="auth-sub">The link may be old, or the page may have moved.</p>
        <Link href="/" className="btn btn-primary auth-submit">Back to the home page</Link>
        <p className="auth-switch"><Link href="/#courses">Browse courses</Link> · <Link href="/login">Sign in</Link></p>
      </div>
    </main>
  );
}
