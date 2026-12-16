import { Suspense } from "react";
import CheckoutForm from "@/components/CheckoutForm";

export const metadata = { title: "Checkout — Learn Stark AI Video Academy" };

export default function Page() {
  return (
    <Suspense>
      <CheckoutForm />
    </Suspense>
  );
}
