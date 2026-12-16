import { Suspense } from "react";
import CheckoutForm from "@/components/CheckoutForm";

export const metadata = { title: "Checkout — LearnStark AI Video Academy" };

export default function Page() {
  return (
    <Suspense>
      <CheckoutForm />
    </Suspense>
  );
}
