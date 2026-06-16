'use client';

import { useState, useEffect, use } from 'react';
import Link from 'next/link';
import { storeApi } from '@/lib/api/stores';
import { getErrorMessage } from '@/lib/api/index';
import { useToast } from '@/components/ui/Toast';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { LoadingSkeleton } from '@/components/ui/Loading';
import { cn } from '@/lib/utils';
import { formatDate } from '@/lib/utils';
import type { Store } from '@/types';
import {
  Store as StoreIcon,
  MapPin,
  Phone,
  Mail,
  Globe,
  Star,
  Clock,
  Calendar,
  DollarSign,
  Package,
  Truck,
  CreditCard,
  Banknote,
  Wifi,
  ShoppingBag,
  User,
  Hash,
  FileText,
  Receipt,
  Building2,
  Navigation,
  Pencil,
  CheckCircle2,
  XCircle,
  Warehouse,
  ExternalLink,
  AlertCircle,
  Printer,
} from 'lucide-react';

const DAY_LABELS: Record<string, string> = {
  monday: 'Mon',
  tuesday: 'Tue',
  wednesday: 'Wed',
  thursday: 'Thu',
  friday: 'Fri',
  saturday: 'Sat',
  sunday: 'Sun',
  mon: 'Mon',
  tue: 'Tue',
  wed: 'Wed',
  thu: 'Thu',
  fri: 'Fri',
  sat: 'Sat',
  sun: 'Sun',
  '0': 'Sun',
  '1': 'Mon',
  '2': 'Tue',
  '3': 'Wed',
  '4': 'Thu',
  '5': 'Fri',
  '6': 'Sat',
};

const STORE_TYPE_VARIANT: Record<
  string,
  'primary' | 'info' | 'warning' | 'secondary' | 'success' | 'error'
> = {
  retail: 'primary',
  warehouse: 'info',
  outlet: 'warning',
  kiosk: 'secondary',
  online: 'success',
  popup: 'error',
  franchise: 'primary',
};

export default function StorePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { error: showError } = useToast();

  const [store, setStore] = useState<Store | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchStore = async () => {
      setIsLoading(true);
      try {
        const response = await storeApi.getById(id);
        if (response.status === 'success' && response.data) {
          setStore(response.data.store);
        }
      } catch (err) {
        showError('Failed to load store', getErrorMessage(err));
      } finally {
        setIsLoading(false);
      }
    };
    fetchStore();
  }, [id, showError]);

  // ── Skeleton ──────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        {/* Header skeleton */}
        <div className="flex items-start justify-between">
          <div className="space-y-3 flex-1">
            <LoadingSkeleton className="h-8 w-56" />
            <LoadingSkeleton className="h-4 w-80" />
            <div className="flex gap-2">
              <LoadingSkeleton className="h-6 w-16 rounded-full" />
              <LoadingSkeleton className="h-6 w-20 rounded-full" />
            </div>
          </div>
          <LoadingSkeleton className="h-9 w-28 rounded-lg" />
        </div>
        {/* Stats skeleton */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <LoadingSkeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
        {/* Content skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <LoadingSkeleton className="h-48 rounded-2xl" />
            <LoadingSkeleton className="h-40 rounded-2xl" />
            <LoadingSkeleton className="h-52 rounded-2xl" />
          </div>
          <div className="space-y-6">
            <LoadingSkeleton className="h-36 rounded-2xl" />
            <LoadingSkeleton className="h-48 rounded-2xl" />
            <LoadingSkeleton className="h-32 rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  // ── Not found ─────────────────────────────────────────────────
  if (!store) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="h-16 w-16 rounded-2xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center mb-4">
          <AlertCircle className="h-8 w-8 text-neutral-400" />
        </div>
        <h2 className="text-xl font-semibold text-neutral-900 dark:text-white">
          Store not found
        </h2>
        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
          This store may have been removed or you don't have access.
        </p>
        <Link href="/stores">
          <Button variant="outline" className="mt-6" size="sm">
            Back to Stores
          </Button>
        </Link>
      </div>
    );
  }

  // ── Helpers ───────────────────────────────────────────────────
  const fullAddress = [
    store.addressLine1,
    store.addressLine2,
    store.city,
    store.state,
    store.postalCode,
    store.country,
  ]
    .filter(Boolean)
    .join(', ');

  const mapUrl =
    store.latitude && store.longitude
      ? `https://www.google.com/maps?q=${store.latitude},${store.longitude}`
      : fullAddress
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress)}`
      : null;

  const storeTypeLabel = store.storeType
    ? store.storeType.charAt(0).toUpperCase() + store.storeType.slice(1)
    : null;

  type DayHours = { open?: string; close?: string; closed?: boolean };
  const operatingHourEntries = store.operatingHours
    ? (Object.entries(store.operatingHours) as [string, DayHours][])
    : [];

  // ── Sub-components ────────────────────────────────────────────
  const SectionCard = ({
    icon: Icon,
    title,
    children,
    action,
    className,
  }: {
    icon: React.ComponentType<{ className?: string }>;
    title: string;
    children: React.ReactNode;
    action?: React.ReactNode;
    className?: string;
  }) => (
    <Card className={cn('p-0 overflow-hidden', className)}>
      <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100 dark:border-neutral-800">
        <div className="flex items-center gap-2.5">
          <div className="h-7 w-7 rounded-lg bg-primary-500/10 flex items-center justify-center">
            <Icon className="h-3.5 w-3.5 text-primary-600 dark:text-primary-400" />
          </div>
          <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-100">
            {title}
          </h3>
        </div>
        {action}
      </div>
      <div className="px-5 py-4">{children}</div>
    </Card>
  );

  const InfoRow = ({
    label,
    value,
    mono,
    href,
  }: {
    label: string;
    value: React.ReactNode;
    mono?: boolean;
    href?: string;
  }) => {
    if (!value && value !== 0) return null;
    return (
      <div className="flex items-start justify-between gap-4 py-2.5 border-b border-neutral-100 dark:border-neutral-800/60 last:border-0">
        <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wide flex-shrink-0 min-w-[120px] pt-px">
          {label}
        </span>
        {href ? (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              'text-sm text-primary-600 dark:text-primary-400 hover:underline inline-flex items-center gap-1 text-right',
              mono && 'font-mono',
            )}
          >
            {value}
            <ExternalLink className="h-3 w-3" />
          </a>
        ) : (
          <span
            className={cn(
              'text-sm text-neutral-900 dark:text-white text-right',
              mono && 'font-mono text-xs',
            )}
          >
            {value}
          </span>
        )}
      </div>
    );
  };

  const CapabilityRow = ({
    icon: Icon,
    label,
    enabled,
  }: {
    icon: React.ComponentType<{ className?: string }>;
    label: string;
    enabled: boolean;
  }) => (
    <div className="flex items-center justify-between py-2.5 border-b border-neutral-100 dark:border-neutral-800/60 last:border-0">
      <div className="flex items-center gap-2.5">
        <Icon
          className={cn(
            'h-4 w-4',
            enabled
              ? 'text-primary-500'
              : 'text-neutral-300 dark:text-neutral-600',
          )}
        />
        <span className="text-sm text-neutral-700 dark:text-neutral-300">
          {label}
        </span>
      </div>
      {enabled ? (
        <CheckCircle2 className="h-4 w-4 text-success-500" />
      ) : (
        <XCircle className="h-4 w-4 text-neutral-300 dark:text-neutral-600" />
      )}
    </div>
  );

  // ── Render ────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      {/* ── Page Header ──────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="flex items-start gap-4">
          {/* Store avatar */}
          <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center shadow-lg shadow-primary-500/25 flex-shrink-0">
            {store.logoUrl ? (
              <img
                src={store.logoUrl}
                alt={store.name}
                className="h-full w-full rounded-2xl object-cover"
              />
            ) : (
              <Building2 className="h-7 w-7 text-white" />
            )}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-neutral-900 dark:text-white leading-tight">
                {store.displayName ?? store.name}
              </h1>
              {store.isDefault && (
                <Badge variant="warning" size="sm">
                  <Star className="h-3 w-3" />
                  Default
                </Badge>
              )}
              <Badge
                variant={store.isActive ? 'success' : 'error'}
                size="sm"
                dot
              >
                {store.isActive ? 'Active' : 'Inactive'}
              </Badge>
            </div>

            {store.displayName && store.name !== store.displayName && (
              <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">
                {store.name}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 mt-1.5">
              {store.storeCode && (
                <span className="inline-flex items-center gap-1 text-xs font-mono text-neutral-500 dark:text-neutral-400">
                  <Hash className="h-3 w-3" />
                  {store.storeCode}
                </span>
              )}
              {storeTypeLabel && (
                <Badge
                  variant={STORE_TYPE_VARIANT[store.storeType ?? ''] ?? 'default'}
                  size="sm"
                >
                  {storeTypeLabel}
                </Badge>
              )}
              {store.isWarehouse && (
                <Badge variant="info" size="sm">
                  <Warehouse className="h-3 w-3" />
                  Warehouse
                </Badge>
              )}
              {(store.city || store.country) && (
                <span className="inline-flex items-center gap-1 text-xs text-neutral-500 dark:text-neutral-400">
                  <MapPin className="h-3 w-3" />
                  {[store.city, store.country].filter(Boolean).join(', ')}
                </span>
              )}
            </div>
          </div>
        </div>

        <Link href={`/stores/${id}/settings`} className="flex-shrink-0">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Pencil className="h-3.5 w-3.5" />}
          >
            Edit Store
          </Button>
        </Link>
      </div>

      {/* ── Quick-stats row ───────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          {
            icon: DollarSign,
            label: 'Currency',
            value: store.currency ?? 'USD',
            sub: store.locale ?? 'en-US',
            color: 'from-emerald-500 to-teal-500',
          },
          {
            icon: Clock,
            label: 'Timezone',
            value: store.timezone ? store.timezone.split('/').pop()?.replace('_', ' ') ?? store.timezone : 'UTC',
            sub: store.timezone ?? 'UTC',
            color: 'from-blue-500 to-indigo-500',
          },
          {
            icon: Calendar,
            label: 'Opened',
            value: store.openingDate ? formatDate(store.openingDate) : 'N/A',
            sub: store.closingDate ? `Closed ${formatDate(store.closingDate)}` : 'Still operating',
            color: 'from-violet-500 to-purple-500',
          },
          {
            icon: Receipt,
            label: 'Receipt Prefix',
            value: store.receiptPrefix ?? '—',
            sub: store.receiptSequence != null ? `Next: #${store.receiptSequence}` : 'Auto',
            color: 'from-orange-500 to-amber-500',
          },
        ].map(({ icon: Icon, label, value, sub, color }) => (
          <Card key={label} className="p-4 flex items-start gap-3">
            <div
              className={cn(
                'h-9 w-9 rounded-xl bg-gradient-to-br flex items-center justify-center flex-shrink-0',
                color,
              )}
            >
              <Icon className="h-4 w-4 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {label}
              </p>
              <p className="text-sm font-semibold text-neutral-900 dark:text-white truncate mt-0.5">
                {value}
              </p>
              {sub && (
                <p className="text-xs text-neutral-400 dark:text-neutral-500 truncate">
                  {sub}
                </p>
              )}
            </div>
          </Card>
        ))}
      </div>

      {/* ── Main Content ─────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left column (2/3) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Store Details */}
          <SectionCard icon={StoreIcon} title="Store Details">
            {store.description && (
              <p className="text-sm text-neutral-600 dark:text-neutral-400 mb-4 leading-relaxed">
                {store.description}
              </p>
            )}
            <InfoRow label="Store Name" value={store.name} />
            {store.displayName && (
              <InfoRow label="Display Name" value={store.displayName} />
            )}
            <InfoRow label="Store Code" value={store.storeCode} mono />
            <InfoRow label="External ID" value={store.externalId} mono />
            <InfoRow label="Store Type" value={storeTypeLabel} />
            <InfoRow label="Timezone" value={store.timezone} />
            <InfoRow label="Locale" value={store.locale} />
            <InfoRow
              label="Opening Date"
              value={store.openingDate ? formatDate(store.openingDate) : null}
            />
            {store.closingDate && (
              <InfoRow
                label="Closing Date"
                value={formatDate(store.closingDate)}
              />
            )}
          </SectionCard>

          {/* Contact */}
          <SectionCard icon={Phone} title="Contact Information">
            <InfoRow
              label="Email"
              value={store.email}
              href={store.email ? `mailto:${store.email}` : undefined}
            />
            <InfoRow
              label="Phone"
              value={store.phone}
              href={store.phone ? `tel:${store.phone}` : undefined}
            />
            {store.fax && <InfoRow label="Fax" value={store.fax} />}
            <InfoRow
              label="Website"
              value={store.website}
              href={store.website ?? undefined}
            />
            {store.managerName && (
              <>
                <div className="my-3 border-t border-neutral-100 dark:border-neutral-800" />
                <InfoRow label="Manager" value={store.managerName} />
                <InfoRow
                  label="Manager Email"
                  value={store.managerEmail}
                  href={
                    store.managerEmail
                      ? `mailto:${store.managerEmail}`
                      : undefined
                  }
                />
                <InfoRow
                  label="Manager Phone"
                  value={store.managerPhone}
                  href={
                    store.managerPhone
                      ? `tel:${store.managerPhone}`
                      : undefined
                  }
                />
              </>
            )}
          </SectionCard>

          {/* Location */}
          {fullAddress && (
            <SectionCard
              icon={MapPin}
              title="Location"
              action={
                mapUrl ? (
                  <a
                    href={mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-primary-600 dark:text-primary-400 hover:underline"
                  >
                    <Navigation className="h-3 w-3" />
                    View Map
                  </a>
                ) : undefined
              }
            >
              <div className="flex items-start gap-3 mb-3">
                <MapPin className="h-4 w-4 text-primary-500 flex-shrink-0 mt-0.5" />
                <address className="not-italic text-sm text-neutral-800 dark:text-neutral-200 leading-relaxed">
                  {store.addressLine1 && <span className="block">{store.addressLine1}</span>}
                  {store.addressLine2 && <span className="block">{store.addressLine2}</span>}
                  {(store.city || store.state || store.postalCode) && (
                    <span className="block">
                      {[store.city, store.state, store.postalCode].filter(Boolean).join(', ')}
                    </span>
                  )}
                  {store.country && <span className="block">{store.country}</span>}
                </address>
              </div>
              {store.latitude && store.longitude && (
                <div className="mt-3 flex items-center gap-2 text-xs text-neutral-400 font-mono">
                  <Globe className="h-3.5 w-3.5" />
                  {store.latitude}, {store.longitude}
                </div>
              )}
            </SectionCard>
          )}

          {/* Operating Hours */}
          {operatingHourEntries.length > 0 && (
            <SectionCard icon={Clock} title="Operating Hours">
              <div className="space-y-0">
                {operatingHourEntries.map(([day, hours]) => {
                  const label = DAY_LABELS[day.toLowerCase()] ?? day;
                  const typedHours = hours as DayHours;
                  const isClosed = typedHours.closed;
                  return (
                    <div
                      key={day}
                      className="flex items-center justify-between py-2 border-b border-neutral-100 dark:border-neutral-800/60 last:border-0"
                    >
                      <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300 w-10">
                        {label}
                      </span>
                      {isClosed ? (
                        <Badge variant="error" size="sm">
                          Closed
                        </Badge>
                      ) : typedHours.open && typedHours.close ? (
                        <span className="text-sm text-neutral-600 dark:text-neutral-400 font-mono">
                          {typedHours.open} – {typedHours.close}
                        </span>
                      ) : (
                        <span className="text-sm text-neutral-400">—</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </SectionCard>
          )}

          {/* Notes */}
          {store.notes && (
            <SectionCard icon={FileText} title="Notes">
              <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed whitespace-pre-wrap">
                {store.notes}
              </p>
            </SectionCard>
          )}
        </div>

        {/* Right column (1/3) */}
        <div className="space-y-6">
          {/* Manager card */}
          {store.managerName && (
            <SectionCard icon={User} title="Manager">
              <div className="flex items-center gap-3 mb-3">
                <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center flex-shrink-0">
                  <span className="text-sm font-bold text-white">
                    {store.managerName
                      .split(' ')
                      .map((n) => n[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase()}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-neutral-900 dark:text-white truncate">
                    {store.managerName}
                  </p>
                  {store.managerEmail && (
                    <p className="text-xs text-neutral-500 truncate">
                      {store.managerEmail}
                    </p>
                  )}
                </div>
              </div>
              {store.managerPhone && (
                <a
                  href={`tel:${store.managerPhone}`}
                  className="inline-flex items-center gap-1.5 text-xs text-primary-600 dark:text-primary-400 hover:underline"
                >
                  <Phone className="h-3 w-3" />
                  {store.managerPhone}
                </a>
              )}
            </SectionCard>
          )}

          {/* Payment Methods */}
          <SectionCard icon={CreditCard} title="Payment Methods">
            <CapabilityRow
              icon={Banknote}
              label="Cash"
              enabled={store.acceptsCash}
            />
            <CapabilityRow
              icon={CreditCard}
              label="Cards"
              enabled={store.acceptsCards}
            />
            <CapabilityRow
              icon={Wifi}
              label="Online Payments"
              enabled={store.acceptsOnlinePayments}
            />
          </SectionCard>

          {/* Fulfillment */}
          <SectionCard icon={Truck} title="Fulfillment Options">
            <CapabilityRow
              icon={ShoppingBag}
              label="In-Store Pickup"
              enabled={store.hasPickup}
            />
            <CapabilityRow
              icon={Truck}
              label="Delivery"
              enabled={store.hasDelivery}
            />
            <CapabilityRow
              icon={Package}
              label="Curbside Pickup"
              enabled={store.hasCurbside}
            />
          </SectionCard>

          {/* Inventory Settings */}
          <SectionCard icon={Package} title="Inventory">
            <CapabilityRow
              icon={Package}
              label="Track Inventory"
              enabled={store.trackInventory}
            />
            <CapabilityRow
              icon={AlertCircle}
              label="Allow Negative Stock"
              enabled={store.allowNegativeInventory}
            />
            <CapabilityRow
              icon={Warehouse}
              label="Is Warehouse"
              enabled={store.isWarehouse}
            />
          </SectionCard>

          {/* Financial */}
          {(store.taxNumber ||
            store.fiscalRegistrationNumber ||
            store.receiptPrefix ||
            store.defaultTaxRateId) && (
            <SectionCard icon={Receipt} title="Financial & Compliance">
              <InfoRow label="Tax Number" value={store.taxNumber} mono />
              <InfoRow
                label="Fiscal Reg."
                value={store.fiscalRegistrationNumber}
                mono
              />
              <InfoRow
                label="Receipt Prefix"
                value={store.receiptPrefix}
                mono
              />
              {store.receiptSequence != null && (
                <InfoRow
                  label="Next Receipt"
                  value={`#${store.receiptSequence}`}
                  mono
                />
              )}
            </SectionCard>
          )}

          {/* Meta */}
          <SectionCard icon={Calendar} title="Record Info">
            <InfoRow
              label="Created"
              value={formatDate(store.createdAt, {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
              })}
            />
            <InfoRow
              label="Last Updated"
              value={formatDate(store.updatedAt, {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
              })}
            />
            <InfoRow label="Store ID" value={store.id} mono />
            {store.externalId && (
              <InfoRow label="External ID" value={store.externalId} mono />
            )}
          </SectionCard>

          {/* Quick nav to sub-sections */}
          <Card className="p-4">
            <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-3">
              Explore Store
            </p>
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: 'Inventory', href: `/stores/${id}/inventory`, icon: Package },
                { label: 'Sales', href: `/stores/${id}/sales`, icon: DollarSign },
                { label: 'Purchases', href: `/stores/${id}/purchases`, icon: Truck },
                { label: 'Reports', href: `/stores/${id}/reports`, icon: Printer },
              ].map(({ label, href, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    'flex items-center gap-2 px-3 py-2.5 rounded-xl',
                    'text-sm font-medium transition-all duration-150',
                    'text-neutral-600 dark:text-neutral-400',
                    'bg-neutral-50 dark:bg-neutral-800/50',
                    'hover:bg-primary-50 dark:hover:bg-primary-500/10',
                    'hover:text-primary-600 dark:hover:text-primary-400',
                    'border border-neutral-200 dark:border-neutral-700/50',
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </Link>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
