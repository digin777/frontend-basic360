'use client';

import { usePermissions } from '@/context/PermissionsContext';
import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { Card, CardHeader, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Avatar } from '@/components/ui/Avatar';
import { LoadingSkeleton } from '@/components/ui/Loading';
import { storeApi } from '@/lib/api/stores';
import { taxRateApi } from '@/lib/api/taxRates';
import { productApi } from '@/lib/api/products';
import { categoryApi } from '@/lib/api/categories';
import { supplierApi } from '@/lib/api/suppliers';
import { customerApi } from '@/lib/api/customers';
import { accessApi } from '@/lib/api/access';
import { auditApi } from '@/lib/api/audit';
import { formatRelativeTime } from '@/lib/utils';
import type { AuditLogItem } from '@/types';
import {
  Package, FolderTree, Truck, UserRound, Store, Receipt, Users, Shield,
  Plus, ArrowRight, CheckCircle2, Circle, Clock, RefreshCw, type LucideIcon,
} from 'lucide-react';

type Counts = {
  stores: number | null;
  taxRates: number | null;
  products: number | null;
  categories: number | null;
  suppliers: number | null;
  customers: number | null;
  users: number | null;
};

const emptyCounts: Counts = {
  stores: null, taxRates: null, products: null, categories: null, suppliers: null, customers: null, users: null,
};

/** A count is null when its request failed — shown as "—" rather than a misleading 0. */
const denied = () => Promise.reject(new Error('no access'));
const settled = <T,>(r: PromiseSettledResult<T>, pick: (v: T) => number | undefined): number | null =>
  r.status === 'fulfilled' ? pick(r.value) ?? null : null;

const countTree = (nodes: Array<{ children: unknown[] }>): number =>
  nodes.reduce((n, c) => n + 1 + countTree(c.children as Array<{ children: unknown[] }>), 0);

const colorClasses: Record<string, string> = {
  primary: 'bg-primary-500/10 text-primary-600 dark:text-primary-400',
  accent: 'bg-accent-500/10 text-accent-600 dark:text-accent-400',
  success: 'bg-success-500/10 text-success-600 dark:text-success-400',
  info: 'bg-info-500/10 text-info-600 dark:text-info-400',
};

export default function DashboardPage() {
  const { user, roles } = useAuth();

  const [counts, setCounts] = useState<Counts>(emptyCounts);
  const [activity, setActivity] = useState<AuditLogItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activityFailed, setActivityFailed] = useState(false);
  const { can, canAccess, loaded: permissionsLoaded } = usePermissions();
  const canViewAudit = can('audit.view');
  // Only ask for what the person may view: no pointless 403s, and no cards for screens they cannot open.
  const viewFlags = ['stores', 'taxRates', 'products', 'categories', 'suppliers', 'customers'].map((m) => can(`${m}.view`)).concat(can('users.view'));
  const viewKey = viewFlags.join(',');

  const load = useCallback(async () => {
    setIsLoading(true);
    const [stores, taxRates, products, categories, suppliers, customers, users, audit] = await Promise.allSettled([
      viewFlags[0] ? storeApi.getAll({ limit: 1 }) : denied(),
      viewFlags[1] ? taxRateApi.getAll({ limit: 1 }) : denied(),
      viewFlags[2] ? productApi.getAll({ limit: 1 }) : denied(),
      viewFlags[3] ? categoryApi.getTree() : denied(),
      viewFlags[4] ? supplierApi.getAll({ limit: 1 }) : denied(),
      viewFlags[5] ? customerApi.getAll({ limit: 1 }) : denied(),
      viewFlags[6] ? accessApi.listUsers({ limit: 1 }) : denied(),
      canViewAudit ? auditApi.getRecent(8) : Promise.reject(new Error('no audit access')),
    ]);

    setCounts({
      stores: settled(stores, (r) => r.data?.pagination.total),
      taxRates: settled(taxRates, (r) => r.data?.pagination.total),
      products: settled(products, (r) => r.data?.pagination.total),
      categories: settled(categories, (r) => (r.data ? countTree(r.data.categories) : undefined)),
      suppliers: settled(suppliers, (r) => r.data?.pagination.total),
      customers: settled(customers, (r) => r.data?.pagination.total),
      users: settled(users, (r) => r.data?.pagination?.total),
    });

    if (audit.status === 'fulfilled') {
      setActivity(audit.value.data?.data ?? []);
      setActivityFailed(false);
    } else {
      setActivity([]);
      setActivityFailed(true);
    }
    setIsLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canViewAudit, viewKey]);

  useEffect(() => { load(); }, [load]);

  const allTiles: Array<{ label: string; value: number | null; href: string; icon: LucideIcon; color: keyof typeof colorClasses }> = [
    { label: 'Products', value: counts.products, href: '/products', icon: Package, color: 'primary' },
    { label: 'Customers', value: counts.customers, href: '/customers', icon: UserRound, color: 'accent' },
    { label: 'Suppliers', value: counts.suppliers, href: '/suppliers', icon: Truck, color: 'success' },
    { label: 'Categories', value: counts.categories, href: '/categories', icon: FolderTree, color: 'info' },
  ];

  const tiles = allTiles.filter((t) => canAccess(t.href));

  // Setup guidance mirrors the recommended build order: store → tax → categories → suppliers → products → customers.
  const allSetupSteps = [
    { label: 'Create a store', done: (counts.stores ?? 0) > 0, known: counts.stores !== null, href: '/stores' },
    { label: 'Add a tax rate', done: (counts.taxRates ?? 0) > 0, known: counts.taxRates !== null, href: '/tax-rates' },
    { label: 'Set up categories', done: (counts.categories ?? 0) > 0, known: counts.categories !== null, href: '/categories' },
    { label: 'Add suppliers', done: (counts.suppliers ?? 0) > 0, known: counts.suppliers !== null, href: '/suppliers' },
    { label: 'Add products', done: (counts.products ?? 0) > 0, known: counts.products !== null, href: '/products' },
    { label: 'Register customers', done: (counts.customers ?? 0) > 0, known: counts.customers !== null, href: '/customers' },
  ];
  const setupSteps = allSetupSteps.filter((st) => canAccess(st.href));
  const doneCount = setupSteps.filter((s) => s.done).length;
  const nextStep = setupSteps.find((s) => s.known && !s.done);

  const allQuickActions: Array<{ label: string; href: string; icon: LucideIcon }> = [
    { label: 'Add product', href: '/products', icon: Package },
    { label: 'Add customer', href: '/customers', icon: UserRound },
    { label: 'Manage categories', href: '/categories', icon: FolderTree },
    { label: 'Add supplier', href: '/suppliers', icon: Truck },
  ];

  const quickActions = allQuickActions.filter((q) => canAccess(q.href));

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white">
            Welcome back, {user?.firstName || 'User'}!
          </h1>
          <p className="mt-1 text-neutral-600 dark:text-neutral-400">
            Here&apos;s what&apos;s happening with your organization today.
          </p>
        </div>
        <Button variant="outline" onClick={load} isLoading={isLoading} leftIcon={<RefreshCw className="h-4 w-4" />}>
          Refresh
        </Button>
      </div>

      {/* Catalog stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {tiles.map((t) => {
          const Icon = t.icon;
          return (
            <Link key={t.label} href={t.href} className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 rounded-2xl">
              <Card variant="default" hover className="group h-full">
                <CardContent>
                  <div className="flex items-start justify-between">
                    <div className={`h-12 w-12 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110 ${colorClasses[t.color]}`}>
                      <Icon className="h-6 w-6" />
                    </div>
                    <ArrowRight className="h-4 w-4 text-neutral-300 group-hover:text-primary-500 transition-colors" />
                  </div>
                  <div className="mt-4">
                    {isLoading ? (
                      <LoadingSkeleton className="h-8 w-16" />
                    ) : (
                      <p className="text-2xl font-bold text-neutral-900 dark:text-white">
                        {t.value === null ? '—' : t.value.toLocaleString()}
                      </p>
                    )}
                    <p className="text-sm text-neutral-500 dark:text-neutral-400">{t.label}</p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Organisation numbers */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: 'Stores', value: counts.stores, href: '/stores', icon: Store },
          { label: 'Tax rates', value: counts.taxRates, href: '/tax-rates', icon: Receipt },
          { label: 'Team members', value: counts.users, href: '/users', icon: Users },
        ].filter((m) => canAccess(m.href)).map((m) => {
          const Icon = m.icon;
          return (
            <Link key={m.label} href={m.href} className="flex items-center gap-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-4 py-3 hover:border-primary-500/50 transition-colors">
              <Icon className="h-5 w-5 text-neutral-400" />
              <span className="text-sm text-neutral-600 dark:text-neutral-400 flex-1">{m.label}</span>
              <span className="font-semibold text-neutral-900 dark:text-white">
                {isLoading ? '…' : m.value === null ? '—' : m.value.toLocaleString()}
              </span>
            </Link>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Setup progress */}
          <Card variant="default">
            <CardHeader
              title="Catalog setup"
              description={isLoading ? 'Checking your setup…' : `${doneCount} of ${setupSteps.length} steps complete`}
              action={nextStep ? (
                <Link href={nextStep.href}>
                  <Button size="sm" rightIcon={<ArrowRight className="h-4 w-4" />}>Next: {nextStep.label}</Button>
                </Link>
              ) : undefined}
            />
            <CardContent>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {setupSteps.map((step) => (
                  <li key={step.label}>
                    <Link href={step.href} className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors">
                      {step.done ? (
                        <CheckCircle2 className="h-5 w-5 text-success-500 flex-shrink-0" aria-label="Done" />
                      ) : (
                        <Circle className="h-5 w-5 text-neutral-300 flex-shrink-0" aria-label={step.known ? 'To do' : 'Unknown'} />
                      )}
                      <span className={`text-sm ${step.done ? 'text-neutral-500 line-through' : 'text-neutral-900 dark:text-white font-medium'}`}>
                        {step.label}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          {/* Recent activity (audit log) */}
          <Card variant="default">
            <CardHeader title="Recent Activity" description="Latest changes recorded in your organization" />
            <CardContent>
              {isLoading ? (
                <div className="space-y-4">{[0, 1, 2].map((i) => <LoadingSkeleton key={i} className="h-10 w-full" />)}</div>
              ) : !canViewAudit && permissionsLoaded ? (
                <p className="text-sm text-neutral-500">The activity log is available to people with the &ldquo;View audit log&rdquo; permission.</p>
              ) : activityFailed ? (
                <p className="text-sm text-neutral-500">Activity couldn&apos;t be loaded right now.</p>
              ) : activity.length === 0 ? (
                <p className="text-sm text-neutral-500">No activity recorded yet. Changes you make will appear here.</p>
              ) : (
                <ul className="space-y-1">
                  {activity.map((a) => (
                    <li key={a.id} className="flex items-start gap-4 p-3 rounded-xl hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors">
                      <Avatar name={a.actorEmail ?? 'System'} size="sm" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-neutral-900 dark:text-white break-words">{a.description}</p>
                        <p className="mt-1 text-xs text-neutral-500 flex items-center gap-2">
                          <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{formatRelativeTime(a.createdAt)}</span>
                          <span>· {a.actorEmail ?? 'System'}</span>
                          {a.outcome !== 'success' && <Badge variant="error" size="sm">{a.outcome}</Badge>}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card variant="default">
            <CardHeader title="Quick Actions" />
            <CardContent>
              <div className="space-y-2">
                {quickActions.map((q) => {
                  const Icon = q.icon;
                  return (
                    <Link key={q.label} href={q.href} className="block">
                      <Button variant="ghost" fullWidth className="justify-start" leftIcon={<Icon className="h-4 w-4" />}>
                        {q.label}
                        <Plus className="h-3 w-3 ml-auto text-neutral-400" />
                      </Button>
                    </Link>
                  );
                })}
                <Link href="/users" className="block">
                  <Button variant="ghost" fullWidth className="justify-start" leftIcon={<Users className="h-4 w-4" />}>Invite user</Button>
                </Link>
                <Link href="/roles" className="block">
                  <Button variant="ghost" fullWidth className="justify-start" leftIcon={<Shield className="h-4 w-4" />}>Configure roles</Button>
                </Link>
              </div>
            </CardContent>
          </Card>

          <Card variant="default">
            <CardHeader title="Your Roles" />
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {roles.length > 0 ? (
                  roles.map((role) => (
                    <Badge key={role} variant="primary" size="sm">{role.split('/').pop()}</Badge>
                  ))
                ) : (
                  <p className="text-sm text-neutral-500">No roles assigned</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
