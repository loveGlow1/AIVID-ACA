import { Suspense } from "react";
import Welcome from "@/components/Welcome";

export const metadata = { title: "Payment — LearnStark AI Video Academy" };

export default function Page() {
  return (
    <Suspense>
      <Welcome />
    </Suspense>
  );
}
