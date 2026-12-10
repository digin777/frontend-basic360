import type { Metadata } from 'next';
import Link from 'next/link';
import { MarketingShell } from '@/components/marketing/MarketingShell';

export const metadata: Metadata = { title: 'Documentation | Basic360', description: 'How to set up your company, stores, products and team in Basic360.' };

export default function DocsPage() {
  return (
    <MarketingShell title="Documentation" intro="A short guide to getting your company running on Basic360.">
      <section>
        <h2>1. Create your company</h2>
        <p>
          <Link href="/signup">Sign up</Link> with a company name and a short address (for example <code>westore</code>).
          Your team signs in at <code>your-address.&lt;domain&gt;</code>. The person who signs up becomes the company
          owner with full access.
        </p>
      </section>
      <section>
        <h2>2. Set up your catalogue</h2>
        <ul>
          <li><strong>Categories and suppliers:</strong> create these first so products can be organised and reordered.</li>
          <li><strong>Tax rates:</strong> add the rates you charge, then assign one to a product or to a store.</li>
          <li><strong>Products:</strong> add a name, SKU or barcode, cost and selling price, and a picture. Prices are in your company currency.</li>
        </ul>
      </section>
      <section>
        <h2>3. Add your stores</h2>
        <p>
          Each store has its own currency, receipt settings, opening hours and stock. Add starting stock under the
          store&apos;s <strong>Inventory</strong> tab, and use <strong>Prices</strong> for store-specific pricing.
        </p>
      </section>
      <section>
        <h2>4. Invite your team</h2>
        <p>
          Under <strong>Users</strong>, add people and give each one a role. <strong>Admin</strong> can do everything,
          <strong> Manager</strong> runs a store day to day, and <strong>Cashier</strong> sells at the till. Under
          <strong> Roles &amp; Permissions</strong> you can change what each role may do, or create your own.
        </p>
      </section>
      <section>
        <h2>5. Run the till</h2>
        <p>
          Cashiers clock in, open a cash drawer with their starting float, sell, and count the drawer at the end of
          their shift. Managers see the expected cash for every open drawer and review closed ones under
          <strong> Shifts &amp; Drawer</strong>.
        </p>
      </section>
      <section>
        <h2>Need a hand?</h2>
        <p>Visit the <Link href="/support">support page</Link>.</p>
      </section>
    </MarketingShell>
  );
}
