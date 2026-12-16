import Link from "next/link";
import { SUPPORT_EMAIL } from "@/lib/support";

const QA = [
  ["How do I get access?", "Pick a plan and pay securely with Paystack. Your account is created automatically the moment the payment is confirmed, and you choose your password right after. You don't need an account first."],
  ["How long does my access last?", "It depends on the plan, and it is always shown before you pay. Some plans give a set number of viewing days within a window, some give 31 days of access, and the Premium Bundle gives lifetime access to every course. Plans are one-time payments and never renew automatically."],
  ["What is a viewing day?", "On a viewing-day plan, a day is counted the first time you press play on a course that day (Nigerian time). Simply opening the site doesn't use one. You can spread your days across the whole window."],
  ["Can I try a course before I pay?", "Yes. The first lesson of a course is a free preview on its course page, so you can see exactly how the lessons look and sound before you buy."],
  ["Can I watch without internet?", "Yes. While your access is active, open a lesson in your dashboard and tap “Save for offline”. It then plays without a connection until your access ends."],
  ["Which payment methods work?", "Cards, bank transfer and USSD through Paystack, in Nigerian Naira (₦)."],
  ["What if something goes wrong or I want a refund?", null],
  ["I forgot my password.", "On the sign in page choose “Forgot password?” and we'll email you a reset link."]
];

export default function Faq() {
  return (
    <section className="section faq" id="faq">
      <span className="section-label">FAQ</span>
      <h2>Questions, Answered</h2>
      <div className="faq-list">
        {QA.map(([q, a]) => (
          <details key={q} className="faq-item">
            <summary>{q}</summary>
            {a ? <p>{a}</p> : (
              <p>You can ask for a refund within 7 days if you haven't started the course, and we always fix or refund payment problems. Read the full <Link href="/refunds">Refund Policy</Link>, or write to <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> with your payment reference.</p>
            )}
          </details>
        ))}
      </div>
    </section>
  );
}
