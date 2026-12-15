import { redirect } from "next/navigation";

// No separate sign up: an account is created automatically after a confirmed payment.
export default function Page() {
  redirect("/#pricing");
}
