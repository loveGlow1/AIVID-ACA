import { Suspense } from "react";
import Welcome from "@/components/Welcome";

export const metadata = { title: "Payment — Learn Stark AI Video Academy" };

export default function Page() {
  return (
    <Suspense>
      <Welcome />
    </Suspense>
  );
}
