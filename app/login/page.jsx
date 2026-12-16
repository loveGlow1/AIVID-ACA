import { Suspense } from "react";
import AuthForm from "@/components/AuthForm";

export const metadata = { title: "Sign in — Learn Stark AI Video Academy" };

export default function Page() {
  return (
    <Suspense>
      <AuthForm />
    </Suspense>
  );
}
