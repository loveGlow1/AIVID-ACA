import LegalPage from "@/components/LegalPage";
import { SUPPORT_EMAIL } from "@/lib/support";
import { COMPANY_NAME, COMPANY_KIND } from "@/lib/company";

export const metadata = { title: "Privacy Policy — Learn Stark AI Video Academy" };

export default function Page() {
  return (
    <LegalPage title="Privacy Policy" intro={`This explains what personal information ${COMPANY_NAME}, ${COMPANY_KIND}, collects through Learn Stark AI Video Academy, why, who helps us handle it, and the choices you have. We are the controller of the personal information described here.`}>
      <h2>1. What we collect</h2>
      <ul>
        <li><strong>Account details:</strong> your name and email address, and your password (stored in scrambled form; we cannot read it).</li>
        <li><strong>Purchase records:</strong> which plan or course you bought, the amount, the payment reference and status, and when your access starts and ends. We do <em>not</em> receive or store your card number or bank login; Paystack collects these.</li>
        <li><strong>Learning activity:</strong> which lessons you have watched or finished, where you stopped, and which days you used a viewing day.</li>
        <li><strong>Things you write:</strong> reviews and messages you send to support.</li>
        <li><strong>Newsletter:</strong> if you subscribe on the home page we keep your email address to send tutorials and updates. Every message lets you ask to be removed, and you can also email us.</li>
        <li><strong>Technical data:</strong> sign-in cookies, basic request logs, and information stored on your device (see section 5).</li>
      </ul>

      <h2>2. Why we use it</h2>
      <ul>
        <li>To create your account and give you the courses you paid for.</li>
        <li>To confirm payments, apply the right access period and prevent duplicate or fraudulent use.</li>
        <li>To remember your progress and let you continue where you stopped.</li>
        <li>To answer support requests and send important account or payment messages (for example a password reset).</li>
        <li>To keep the platform secure and to meet legal and accounting duties.</li>
      </ul>
      <p>We do not sell your personal information and we do not show third-party advertising.</p>

      <h2>3. Who we share it with</h2>
      <p>We use trusted service providers to run the academy. They only process data for that purpose:</p>
      <ul>
        <li><strong>Paystack</strong> processes your payment.</li>
        <li><strong>Supabase</strong> hosts our database, sign-in system and private video and file storage.</li>
        <li><strong>Vercel</strong> hosts the website.</li>
      </ul>
      <p>These providers may process data on servers outside Nigeria. We may also disclose information when the law or a competent authority requires it.</p>

      <h2>4. How long we keep it</h2>
      <p>We keep your account and learning data while your account exists. Payment records are kept for as long as needed for accounting, tax and dispute purposes. If you ask us to delete your account we will delete or anonymise your personal information, except records we must keep by law.</p>

      <h2>5. Cookies and information on your device</h2>
      <p>We use only what is needed for the site to work: a sign-in cookie to keep you logged in and a short-lived cookie during password reset. If you use &quot;Save for offline&quot;, the lesson video is stored in your browser&apos;s own storage on your device, together with a small copy of your course list so the dashboard can open without internet. This stays on your device, is removed when your access ends or you remove it, and can also be cleared from your browser settings. We do not use advertising or tracking cookies.</p>

      <h2>6. Your rights</h2>
      <p>Under Nigerian data protection law you can ask to see the personal information we hold about you, correct it, ask us to delete it, object to certain uses, or ask for a copy. You can change your name and password yourself in Settings. For anything else, email us and we will respond within a reasonable time. You may also complain to the Nigeria Data Protection Commission.</p>

      <h2>7. Security</h2>
      <p>Videos and downloads are kept in private storage and are only released to accounts with active access. Sign-in and data transfer use encryption. No system is perfectly secure, so please use a strong password and keep it private.</p>

      <h2>8. Children</h2>
      <p>The academy is intended for people aged 18 and over, or younger people with a parent or guardian&apos;s permission and supervision.</p>

      <h2>9. Changes</h2>
      <p>We may update this policy. The date at the top shows the latest version.</p>

      <h2>10. Contact</h2>
      <p>Privacy questions or requests: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</p>
    </LegalPage>
  );
}
