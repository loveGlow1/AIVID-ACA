import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import ResetForm from "@/components/ResetForm";

export const metadata = { title: "Choose a new password — Learn Stark AI Video Academy" };

// Only reachable right after clicking a password-reset email link; otherwise use Settings (which asks for the current password).
export default async function Page() {
  const jar = await cookies();
  if (!jar.get("aa_recovery")) redirect("/dashboard#settings");
  return <ResetForm />;
}
