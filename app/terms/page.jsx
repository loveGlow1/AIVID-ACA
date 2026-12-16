import LegalPage from "@/components/LegalPage";
import { SUPPORT_EMAIL } from "@/lib/support";
import { COMPANY_NAME, COMPANY_KIND } from "@/lib/company";

export const metadata = { title: "Terms of Service — Learn Stark AI Video Academy" };

export default function Page() {
  return (
    <LegalPage title="Terms of Service" intro={`These terms are an agreement between you and ${COMPANY_NAME}, ${COMPANY_KIND} (“we”, “us”), which runs Learn Stark AI Video Academy. They explain what you are buying and the rules for using it. By paying for a plan or creating an account you agree to them.`}>
      <h2>1. What we sell</h2>
      <p>We sell online video courses about creating videos with AI tools. Each course contains video lessons and may include downloadable files such as PDF guides and prompt sheets. Everything is digital. Nothing is posted to you and no physical product is sold.</p>
      <p>Courses are sold through plans. A plan gives you access to the courses listed on it. The plan name, the courses it includes, its price in Nigerian Naira (₦) and its access period are shown on the checkout screen before you pay. The price shown at checkout is the price you pay.</p>

      <h2>2. Access periods</h2>
      <p>Every plan has one of these access types, always stated before you pay:</p>
      <ul>
        <li><strong>Timed access (for example 31 days).</strong> You can watch the included courses as often as you like from the moment your payment is confirmed until the period ends.</li>
        <li><strong>Viewing-day access (for example 3 viewing days within 31 days).</strong> You have a set number of viewing days, which you can use on any days inside the window. A viewing day is counted the first time you press play on a course on that calendar day (Nigerian time, Africa/Lagos). Opening the site without pressing play does not use a day. Unused days are lost when the window ends.</li>
        <li><strong>Lifetime access.</strong> You keep access to the included courses for as long as we offer them on the platform. If we ever withdraw a course or close the academy we will give you reasonable notice by email.</li>
      </ul>
      <p>When your access ends, the videos lock and the course stays visible with a renew option. Buying again starts a new access period. For timed plans, new time is added after your current period ends.</p>

      <h2>3. Payment</h2>
      <p>Payments are one-time payments made through Paystack by card, bank transfer or USSD. Plans do not renew automatically and we will never charge you again without a new purchase from you. We do not see or store your card details; Paystack handles them.</p>
      <p>Your access starts only after Paystack confirms your payment. This normally takes seconds. If you were charged and do not see your course within a few minutes, contact us at the email below with your payment reference.</p>

      <h2>4. Your account</h2>
      <ul>
        <li>An account is created for you automatically after your first confirmed payment. You choose your own password.</li>
        <li>Each email address can have one account. Variants of the same email (for example with a plus tag or extra dots) count as the same address.</li>
        <li>Your account is for you alone. Do not share your login or the lesson content with other people. We may suspend accounts that are shared or used from many places at once.</li>
        <li>Keep your password private. You are responsible for activity on your account.</li>
      </ul>

      <h2>5. What you may do with the content</h2>
      <p>When you buy a plan we give you a personal, non-exclusive, non-transferable licence to watch the courses and use the downloads for your own learning and for your own video projects.</p>
      <p>You may not copy, re-upload, resell, share, publish or give away the lessons, downloads or recordings of them, in whole or in part. You may not use screen recording or other tools to copy and distribute the lessons.</p>
      <p>Lesson videos are for watching inside the academy. They cannot be downloaded as files; only PDFs and other study materials we provide can be downloaded.</p>
      <p>The &quot;Save for offline&quot; feature lets you keep a lesson on your own device so it plays without internet. It is for your personal use only. Offline copies stop working and are removed when your access ends.</p>
      <p>All course content, branding and materials belong to {COMPANY_NAME} or its licensors. Videos and projects you make yourself using what you learn belong to you, subject to the terms of the AI tools you use.</p>

      <h2>6. What the courses are, and are not</h2>
      <p>The courses teach techniques and workflows for AI video creation. They are educational. We do not promise any particular result, income, audience or career outcome.</p>
      <p>AI tools change quickly. Prices, features and terms of third-party tools mentioned in the courses are set by their owners and are not included in your plan. Some tools may need their own paid subscription.</p>

      <h2>7. Reviews</h2>
      <p>If you write a review it may be shown on the course page with the name on your account. Keep it honest and respectful. We may remove reviews that are abusive or unrelated.</p>

      <h2>8. Acceptable use</h2>
      <p>Do not try to bypass access limits, download videos by unauthorised means, interfere with the site, or use it for anything unlawful. We may suspend or close an account that breaks these terms, and we may do so without a refund where the breach is serious.</p>

      <h2>9. Availability and changes</h2>
      <p>We work to keep the academy available but cannot promise it will never be interrupted. We may update, add or reorganise lessons and courses. We may change these terms; the date at the top shows the latest version, and changes do not affect a plan you have already paid for unless the law requires it.</p>

      <h2>10. Liability</h2>
      <p>The courses and site are provided as they are. To the extent the law allows, we are not liable for indirect or consequential loss, and our total liability to you for any claim is limited to the amount you paid for the plan the claim relates to. Nothing in these terms limits rights you have under Nigerian consumer law that cannot be limited.</p>

      <h2>11. Refunds</h2>
      <p>Our <a href="/refunds">Refund Policy</a> is part of these terms.</p>

      <h2>12. Governing law</h2>
      <p>These terms are governed by the laws of the Federal Republic of Nigeria.</p>

      <h2>13. Contact</h2>
      <p>Questions, payment problems or account help: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</p>
    </LegalPage>
  );
}
