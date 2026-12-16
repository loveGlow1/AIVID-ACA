import LegalPage from "@/components/LegalPage";
import { SUPPORT_EMAIL } from "@/lib/support";
import { COMPANY_NAME, COMPANY_KIND } from "@/lib/company";

export const metadata = { title: "Refund Policy — Learn Stark AI Video Academy" };

export default function Page() {
  return (
    <LegalPage title="Refund Policy" intro={`Refunds are handled by ${COMPANY_NAME}, the company that runs Learn Stark AI Video Academy. Our courses are digital and become available the moment you pay, so refunds work a little differently from physical goods. Here is exactly when we refund.`}>
      <h2>1. 7-day unused refund</h2>
      <p>You can ask for a full refund within <strong>7 days of your payment</strong> if you have not started using what you bought. That means:</p>
      <ul>
        <li>you have not pressed play on any lesson of the purchased courses (so no viewing day has been counted),</li>
        <li>you have not downloaded any course files, and</li>
        <li>you have not saved any lesson for offline use.</li>
      </ul>
      <p>Opening the dashboard, watching the free preview lesson on a course page, or reading course descriptions does not count as using the course.</p>

      <h2>2. Problems we will always fix or refund</h2>
      <ul>
        <li><strong>You were charged but got no access.</strong> We will activate your access. If we cannot do so within 3 working days, we refund you in full.</li>
        <li><strong>You were charged twice for the same plan.</strong> We refund the duplicate payment in full.</li>
        <li><strong>The lessons will not play because of a fault on our side</strong> and we cannot fix it within 7 days of you reporting it. We refund you in full for the affected plan.</li>
        <li><strong>The course is materially different from how it was described</strong> on its page when you bought it. Tell us within 7 days and we will refund you.</li>
      </ul>

      <h2>3. What we do not refund</h2>
      <ul>
        <li>Plans where you have already watched lessons, used a viewing day, downloaded files or saved lessons offline, except under section 2.</li>
        <li>Access that has expired, or viewing days you chose not to use.</li>
        <li>Change of mind after the 7-day period, or because a third-party AI tool changed its price, features or availability.</li>
        <li>Accounts closed for breaking our <a href="/terms">Terms of Service</a>, such as sharing or copying content.</li>
      </ul>

      <h2>4. How to ask</h2>
      <p>Email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> from the email address you used to buy, with your payment reference (it starts with <code>aa_</code> and is shown on your Purchases page and in your Paystack receipt). Tell us briefly why you are asking. We reply within 2 working days.</p>

      <h2>5. How refunds are paid</h2>
      <p>Approved refunds go back to the card, bank account or method you paid with, through Paystack. We start the refund within 3 working days of approving it. After that it usually takes 5 to 10 working days to appear, depending on your bank. When a refund is paid, the access it covered ends.</p>

      <h2>6. Failed payments</h2>
      <p>If a payment fails and your money was taken, your bank or Paystack normally reverses it automatically within a few days. If it does not, contact us with the reference and we will help trace it.</p>
    </LegalPage>
  );
}
