'use client';

import { useState, useEffect, use } from 'react';
import Link from 'next/link';
import { usePermissions } from '@/context/PermissionsContext';
import { storeApi } from '@/lib/api/stores';
import { storeHoursApi, type ResolvedDay } from '@/lib/api/storeHours';
import { storeDayLabel } from '@/lib/storeHours';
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
  MapPin,
  Phone,
  Mail,
  Globe,
  Star,
  Clock,
  Calendar,
  Package,
  Truck,
  CreditCard,
  Banknote,
  Wifi,
  ShoppingBag,
  Building2,
  Navigation,
  Pencil,
  ExternalLink,
  AlertCircle,
  Copy,
  Check,
  Hash,
  Receipt,
  Coins,
  Warehouse,
  BarChart3,
  ShoppingCart,
  User,
  Printer,
  Car,
  FileText,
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
  // Today as the store sees it (a holiday or special hours). Only a note: if it cannot be read the page is unchanged.
  const [todayInfo, setTodayInfo] = useState<ResolvedDay | null>(null);
  useEffect(() => {
    let live = true;
    storeHoursApi.today(id).then((r) => { if (live) setTodayInfo(r.data?.day ?? null); }).catch(() => { if (live) setTodayInfo(null); });
    return () => { live = false; };
  }, [id]);
  const { error: showError } = useToast();
  const { canAccess } = usePermissions();

  const [store, setStore] = useState<Store | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [copied, setCopied] = useState(false);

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

  const mapQuery =
    store.latitude && store.longitude
      ? `${store.latitude},${store.longitude}`
      : fullAddress;
  const mapEmbedUrl = mapQuery
    ? `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&z=15&output=embed`
    : null;

  const weekdayKeys = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const todayKey = weekdayKeys[new Date().getDay()];

  const hoursByDay = new Map<string, DayHours>();
  if (store.operatingHours) {
    for (const [day, hours] of Object.entries(store.operatingHours)) {
      const key = day.toLowerCase();
      const normalized =
        key.length <= 3
          ? ({ sun: 'sunday', mon: 'monday', tue: 'tuesday', wed: 'wednesday', thu: 'thursday', fri: 'friday', sat: 'saturday' } as Record<string, string>)[key] ?? key
          : key;
      const numeric = { '0': 'sunday', '1': 'monday', '2': 'tuesday', '3': 'wednesday', '4': 'thursday', '5': 'friday', '6': 'saturday' }[key];
      hoursByDay.set(numeric ?? normalized, hours as DayHours);
    }
  }

  const copyAddress = async () => {
    if (!fullAddress) return;
    try {
      await navigator.clipboard.writeText(fullAddress);
    } catch {
      /* clipboard may be unavailable */
    }
  };

  const onCopyAddress = async () => {
    await copyAddress();
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const payments = [
    { label: 'Cash', enabled: store.acceptsCash, icon: Banknote },
    { label: 'Cards', enabled: store.acceptsCards, icon: CreditCard },
    { label: 'Online', enabled: store.acceptsOnlinePayments, icon: Wifi },
  ];
  const fulfillment = [
    { label: 'Pickup', enabled: store.hasPickup, icon: ShoppingBag },
    { label: 'Delivery', enabled: store.hasDelivery, icon: Truck },
    { label: 'Curbside', enabled: store.hasCurbside, icon: Car },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4 min-w-0">
          <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center flex-shrink-0 overflow-hidden">
            {store.logoUrl ? (
              <img src={store.logoUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <Building2 className="h-7 w-7 text-white" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold text-neutral-900 dark:text-white">
                {store.displayName ?? store.name}
              </h1>
              <Badge variant={store.isActive ? 'success' : 'error'} size="sm" dot>
                {store.isActive ? 'Open for business' : 'Inactive'}
              </Badge>
              {store.isDefault && (
                <Badge variant="warning" size="sm">
                  <Star className="h-3 w-3" />
                  Default
                </Badge>
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-neutral-500 dark:text-neutral-400">
              {storeTypeLabel && (
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5" />
                  {storeTypeLabel}
                </span>
              )}
              {store.isWarehouse && (
                <span className="inline-flex items-center gap-1.5">
                  <Warehouse className="h-3.5 w-3.5" />
                  Warehouse
                </span>
              )}
              {store.storeCode && (
                <span className="inline-flex items-center gap-1.5 font-mono">
                  <Hash className="h-3.5 w-3.5" />
                  {store.storeCode}
                </span>
              )}
              {(store.city || store.country) && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5" />
                  {[store.city, store.country].filter(Boolean).join(', ')}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/stores/${id}/inventory`}>
            <Button variant="outline" size="sm" leftIcon={<Package className="h-3.5 w-3.5" />}>
              Inventory
            </Button>
          </Link>
          {mapUrl && (
            <a href={mapUrl} target="_blank" rel="noopener noreferrer">
              <Button variant="outline" size="sm" leftIcon={<Navigation className="h-3.5 w-3.5" />}>
                Directions
              </Button>
            </a>
          )}
          <Link href={`/stores/${id}/settings`}>
            <Button size="sm" leftIcon={<Pencil className="h-3.5 w-3.5" />}>
              Edit store
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <Card className="lg:col-span-3 p-0 overflow-hidden">
          <div className="relative h-72 bg-neutral-100 dark:bg-neutral-800">
            {mapEmbedUrl ? (
              <iframe
                title={`Map of ${store.displayName ?? store.name}`}
                src={mapEmbedUrl}
                className="absolute inset-0 h-full w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-neutral-400">
                <MapPin className="h-8 w-8 mb-2" />
                <p className="text-sm">No address on this store yet</p>
              </div>
            )}
          </div>
          <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-2.5">
              <MapPin className="h-4 w-4 mt-0.5 text-primary-500 shrink-0" />
              <address className="not-italic text-sm text-neutral-800 dark:text-neutral-200 leading-relaxed">
                {fullAddress || 'Address not set'}
                {store.latitude && store.longitude && (
                  <span className="mt-1 block text-xs font-mono text-neutral-400">
                    {store.latitude}, {store.longitude}
                  </span>
                )}
              </address>
            </div>
            {fullAddress && (
              <button
                type="button"
                onClick={onCopyAddress}
                className="inline-flex items-center gap-1.5 text-sm text-primary-600 dark:text-primary-400 shrink-0"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copied' : 'Copy address'}
              </button>
            )}
          </div>
        </Card>

        <div className="lg:col-span-2 space-y-4">
          <Card className="p-5 space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-neutral-900 dark:text-white">
              <Phone className="h-4 w-4 text-primary-500" />
              Contact
            </h2>
            {store.phone && (
              <a href={`tel:${store.phone}`} className="flex items-center gap-2 text-sm text-neutral-700 dark:text-neutral-300 hover:text-primary-600">
                <Phone className="h-4 w-4 text-neutral-400" />
                {store.phone}
              </a>
            )}
            {store.email && (
              <a href={`mailto:${store.email}`} className="flex items-center gap-2 text-sm text-neutral-700 dark:text-neutral-300 hover:text-primary-600">
                <Mail className="h-4 w-4 text-neutral-400" />
                {store.email}
              </a>
            )}
            {store.fax && (
              <p className="flex items-center gap-2 text-sm text-neutral-700 dark:text-neutral-300">
                <Printer className="h-4 w-4 text-neutral-400" />
                {store.fax}
              </p>
            )}
            {store.website && (
              <a href={store.website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-neutral-700 dark:text-neutral-300 hover:text-primary-600">
                <Globe className="h-4 w-4 text-neutral-400" />
                Website
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {!store.phone && !store.email && !store.website && (
              <p className="text-sm text-neutral-500">No contact details yet.</p>
            )}
            {store.managerName && (
              <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center gap-3">
                <div className="h-9 w-9 rounded-full bg-primary-500/10 text-primary-700 dark:text-primary-300 flex items-center justify-center text-xs font-semibold">
                  {store.managerName.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-medium text-neutral-900 dark:text-white truncate">
                    <User className="h-3.5 w-3.5 text-neutral-400" />
                    {store.managerName}
                  </p>
                  {store.managerEmail && (
                    <a href={`mailto:${store.managerEmail}`} className="mt-0.5 flex items-center gap-1.5 text-xs text-neutral-500 hover:text-primary-600 truncate">
                      <Mail className="h-3 w-3" />
                      {store.managerEmail}
                    </a>
                  )}
                  {store.managerPhone && (
                    <a href={`tel:${store.managerPhone}`} className="mt-0.5 flex items-center gap-1.5 text-xs text-neutral-500 hover:text-primary-600">
                      <Phone className="h-3 w-3" />
                      {store.managerPhone}
                    </a>
                  )}
                </div>
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-neutral-900 dark:text-white mb-3">
              <ShoppingBag className="h-4 w-4 text-primary-500" />
              How customers can shop
            </h2>
            <div className="flex flex-wrap gap-2">
              {[...payments, ...fulfillment].map(({ label, enabled, icon: Icon }) => (
                <span
                  key={label}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium',
                    enabled
                      ? 'bg-primary-500/10 text-primary-700 dark:text-primary-300'
                      : 'bg-neutral-100 text-neutral-400 dark:bg-neutral-800 line-through',
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </span>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-5 lg:col-span-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-neutral-900 dark:text-white mb-3">
            <Clock className="h-4 w-4 text-primary-500" />
            Hours
          </h2>
          {todayInfo && storeDayLabel(todayInfo) && (
            <p role="status" className={cn('mb-3 rounded-lg px-3 py-2 text-sm font-medium', todayInfo.status === 'closed' ? 'bg-error-50 text-error-700 dark:bg-error-900/20 dark:text-error-300' : 'bg-info-50 text-info-700 dark:bg-info-900/20 dark:text-info-300')}>
              {storeDayLabel(todayInfo)}{todayInfo.note ? ` · ${todayInfo.note}` : ''}
            </p>
          )}
          {hoursByDay.size === 0 ? (
            <p className="text-sm text-neutral-500">Hours are not set. Add them when you edit the store.</p>
          ) : (
            <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {weekdayKeys.map((day) => {
                const hours = hoursByDay.get(day);
                const isToday = day === todayKey;
                return (
                  <li key={day} className={cn('flex items-center justify-between py-2.5 text-sm', isToday && 'text-primary-700 dark:text-primary-300 font-medium')}>
                    <span>{DAY_LABELS[day]}{isToday ? ' · today' : ''}</span>
                    <span className="font-mono text-neutral-600 dark:text-neutral-300">
                      {!hours || hours.closed ? 'Closed' : hours.open && hours.close ? `${hours.open} – ${hours.close}` : '—'}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-neutral-900 dark:text-white">
            <Building2 className="h-4 w-4 text-primary-500" />
            At this location
          </h2>
          <dl className="space-y-2.5 text-sm">
            {[
              { icon: Coins, label: 'Currency', value: store.currency ?? 'USD' },
              { icon: Clock, label: 'Timezone', value: store.timezone ?? 'UTC' },
              { icon: Package, label: 'Inventory', value: store.trackInventory ? 'Tracked' : 'Not tracked' },
              { icon: Receipt, label: 'Receipts', value: `${store.receiptPrefix ?? '—'}${store.receiptSequence != null ? ` #${store.receiptSequence}` : ''}` },
              ...(store.taxNumber ? [{ icon: Hash, label: 'Tax number', value: store.taxNumber }] : []),
              ...(store.openingDate ? [{ icon: Calendar, label: 'Opened', value: formatDate(store.openingDate) }] : []),
            ].map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex items-center justify-between gap-4">
                <dt className="inline-flex items-center gap-2 text-neutral-500">
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </dt>
                <dd className="text-neutral-900 dark:text-white text-right">{value}</dd>
              </div>
            ))}
          </dl>
          {store.description && (
            <p className="pt-3 border-t border-neutral-100 dark:border-neutral-800 text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed flex gap-2">
              <FileText className="h-4 w-4 mt-0.5 shrink-0 text-neutral-400" />
              <span>{store.description}</span>
            </p>
          )}
          {store.notes && (
            <p className="text-sm text-neutral-500 leading-relaxed whitespace-pre-wrap">{store.notes}</p>
          )}
          <div className="pt-2 flex flex-wrap gap-2">
            {[
              { label: 'Sales', href: `/stores/${id}/sales`, icon: ShoppingCart },
              { label: 'Purchases', href: `/stores/${id}/purchases`, icon: Truck },
              { label: 'Reports', href: `/stores/${id}/reports`, icon: BarChart3 },
            ].filter((l) => canAccess(l.href)).map(({ label, href, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 px-2.5 py-1.5 text-sm text-neutral-700 dark:text-neutral-300 hover:border-primary-300 hover:text-primary-600"
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </Link>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

