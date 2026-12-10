import type { Metadata } from 'next';
import Link from 'next/link';
import { MarketingShell, SUPPORT_EMAIL } from '@/components/marketing/MarketingShell';

export const metadata: Metadata = { title: 'Support | Basic360', description: 'Get help with Basic360.' };

export default function SupportPage() {
  return (
    <MarketingShell title="Support" intro="Find an answer quickly, or get in touch.">
      <section>
        <h2>Common questions</h2>
        <ul>
          <li><strong>I can&apos;t sign in.</strong> Check you are on your company address, then use &quot;Forgot password&quot; on the sign-in page. A reset code is emailed to you.</li>
          <li><strong>I can&apos;t see a page or button.</strong> Your role does not include it. Ask a company Admin to change your role under Roles &amp; Permissions.</li>
          <li><strong>A product won&apos;t appear at the till.</strong> Make sure it is active, priced in the store&apos;s currency, and has stock in that store.</li>
          <li><strong>My cash drawer doesn&apos;t balance.</strong> Managers can see the expected cash and any variance under Shifts &amp; Drawer.</li>
        </ul>
      </section>
      <section>
        <h2>Contact us</h2>
        {SUPPORT_EMAIL ? (
          <p>Email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. Please include your company address and what you were doing when the problem happened.</p>
        ) : (
          <p>Please contact the administrator of your company, who can reach us on your behalf.</p>
        )}
      </section>
      <section>
        <h2>More</h2>
        <p>Read the <Link href="/docs">documentation</Link> for a step-by-step setup guide.</p>
      </section>
    </MarketingShell>
  );
}
