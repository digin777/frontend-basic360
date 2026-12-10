import type { Metadata } from 'next';
import Link from 'next/link';
import { MarketingShell, SUPPORT_EMAIL } from '@/components/marketing/MarketingShell';

export const metadata: Metadata = { title: 'Terms of Service | Basic360' };

/*
 * Baseline terms so the links in the app resolve. This is general-purpose wording, NOT legal advice:
 * have it reviewed and adapted by a lawyer for your jurisdiction and business before you launch.
 */
export default function TermsPage() {
  return (
    <MarketingShell title="Terms of Service" intro="These terms govern your use of Basic360. By creating an account or using the service, you agree to them.">
      <section>
        <h2>The service</h2>
        <p>Basic360 provides point-of-sale and store management software for businesses. We may improve, change or retire features over time.</p>
      </section>
      <section>
        <h2>Accounts and companies</h2>
        <ul>
          <li>The person who signs up is the company owner and is responsible for the company&apos;s account and for the people they add.</li>
          <li>Keep your credentials confidential and tell us promptly if you suspect unauthorised access.</li>
          <li>You must give accurate information and be allowed to enter into these terms on behalf of your company.</li>
        </ul>
      </section>
      <section>
        <h2>Your data</h2>
        <p>
          You own the data you put into the service (products, prices, customers, sales). You give us permission to
          store and process it only to provide the service to you. See our <Link href="/privacy">Privacy Policy</Link>.
        </p>
      </section>
      <section>
        <h2>Acceptable use</h2>
        <ul>
          <li>Do not break the law, infringe others&apos; rights, or upload harmful or unlawful content.</li>
          <li>Do not attempt to disrupt the service, probe it for weaknesses without permission, or access other companies&apos; data.</li>
          <li>Do not exceed the limits of your plan (such as users, storage and request rates).</li>
        </ul>
      </section>
      <section>
        <h2>Plans and fees</h2>
        <p>Some plans are free and some are paid. Paid plans, prices and billing periods are shown when you choose them. Plan limits apply to your usage.</p>
      </section>
      <section>
        <h2>Availability and changes</h2>
        <p>We aim to keep the service available but do not guarantee uninterrupted operation. We may suspend accounts that breach these terms. We will give notice of material changes to these terms.</p>
      </section>
      <section>
        <h2>Liability</h2>
        <p>The service is provided &quot;as is&quot;. To the extent the law allows, we are not liable for indirect or consequential losses, and our total liability is limited to the fees you paid in the twelve months before the claim.</p>
      </section>
      <section>
        <h2>Contact</h2>
        <p>{SUPPORT_EMAIL ? <>Questions about these terms: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</> : <>Questions about these terms: contact your company administrator or see our <Link href="/support">support page</Link>.</>}</p>
      </section>
    </MarketingShell>
  );
}
