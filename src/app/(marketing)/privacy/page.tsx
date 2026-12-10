import type { Metadata } from 'next';
import Link from 'next/link';
import { MarketingShell, SUPPORT_EMAIL } from '@/components/marketing/MarketingShell';

export const metadata: Metadata = { title: 'Privacy Policy | Basic360' };

/*
 * Baseline policy describing what the app actually stores. It is NOT legal advice: have it reviewed and
 * adapted (data controller details, retention periods, regional requirements) before you launch.
 */
export default function PrivacyPage() {
  return (
    <MarketingShell title="Privacy Policy" intro="What information Basic360 handles, why, and the choices you have.">
      <section>
        <h2>Information we handle</h2>
        <ul>
          <li><strong>Account details:</strong> name, email address, username and a securely hashed password, plus an optional profile picture and time zone.</li>
          <li><strong>Company data you enter:</strong> stores, products, prices, stock, customers, suppliers and sales.</li>
          <li><strong>Usage and security records:</strong> sign-in times, audit logs of changes made in the system, and technical logs such as IP address and browser type.</li>
        </ul>
      </section>
      <section>
        <h2>How we use it</h2>
        <ul>
          <li>To provide, secure and support the service.</li>
          <li>To send essential messages, such as password reset codes.</li>
          <li>To detect abuse and keep the service reliable.</li>
        </ul>
        <p>We do not sell your data.</p>
      </section>
      <section>
        <h2>Who can see it</h2>
        <p>
          Each company&apos;s data is kept separate from other companies&apos;. Inside your company, what people can see
          depends on the role their administrator gave them. Service providers that host or deliver the service
          (such as hosting, file storage and email) process data on our behalf.
        </p>
      </section>
      <section>
        <h2>Security</h2>
        <p>Passwords are hashed, access is permission-controlled and uploads are checked and stored per company. No system is perfectly secure, so please use a strong, unique password.</p>
      </section>
      <section>
        <h2>Your choices</h2>
        <ul>
          <li>You can update your name, email, picture and time zone in your profile and settings.</li>
          <li>Company owners can ask us to export or delete company data.</li>
        </ul>
      </section>
      <section>
        <h2>Contact</h2>
        <p>{SUPPORT_EMAIL ? <>Privacy questions: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</> : <>Privacy questions: contact your company administrator or see our <Link href="/support">support page</Link>.</>} See also our <Link href="/terms">Terms of Service</Link>.</p>
      </section>
    </MarketingShell>
  );
}
