'use client';

import { use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useToast } from '@/components/ui/Toast';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ImageUpload } from '@/components/ui/ImageUpload';
import { Input } from '@/components/ui/Input';
import { Select, selectClassName } from '@/components/ui/Select';
import { TimeZoneSelect } from '@/components/ui/TimeZoneSelect';
import { Badge } from '@/components/ui/Badge';
import { LoadingPage } from '@/components/ui/Loading';
import { storeApi } from '@/lib/api/stores';
import { taxRateApi } from '@/lib/api/taxRates';
import { getErrorMessage } from '@/lib/api/index';
import { CURRENCIES } from '@/lib/currency';
import { useStore } from '@/context/StoreContext';
import { BillFormatSettings } from '@/components/stores/BillFormatSettings';
import { SectionFooter } from '@/components/stores/SectionFooter';
import { ApproverPicker } from '@/components/stores/ApproverPicker';
import { HolidayHours } from '@/components/stores/HolidayHours';
import { useCanManage } from '@/hooks/useCanManage';
import { readShiftPolicy, type ShiftPolicy } from '@/lib/api/shiftSchedule';
import { usePermissions } from '@/context/PermissionsContext';
import type { Store, TaxRateListItem, UpdateStoreData } from '@/types';
import { ArrowLeft, Star } from 'lucide-react';

const STORE_TYPES = ['retail', 'warehouse', 'outlet', 'kiosk', 'online', 'popup', 'franchise'];
const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const;
type Day = (typeof DAYS)[number];
type DayHours = { open: string; close: string; closed: boolean };
type Hours = Record<Day, DayHours>;

const TEXT_FIELDS = [
  'displayName', 'description', 'website', 'currency', 'email', 'phone', 'addressLine1', 'addressLine2', 'city', 'state',
  'postalCode', 'country', 'timezone', 'managerName', 'managerEmail', 'managerPhone', 'receiptPrefix',
  'taxNumber', 'fiscalRegistrationNumber', 'notes', 'logoUrl',
] as const;
const BOOL_FIELDS = [
  'acceptsCash', 'acceptsCards', 'acceptsOnlinePayments', 'hasPickup', 'hasDelivery', 'hasCurbside',
  'trackInventory', 'allowNegativeInventory', 'isWarehouse',
] as const;

type TextKey = (typeof TEXT_FIELDS)[number];
type BoolKey = (typeof BOOL_FIELDS)[number];
type FormState = { name: string; storeCode: string; storeType: string } & Record<TextKey, string> & Record<BoolKey, boolean>;

const SHORT_DAYS: Record<string, Day> = { mon: 'monday', tue: 'tuesday', wed: 'wednesday', thu: 'thursday', fri: 'friday', sat: 'saturday', sun: 'sunday' };
const NUMERIC_DAYS: Record<string, Day> = { '0': 'sunday', '1': 'monday', '2': 'tuesday', '3': 'wednesday', '4': 'thursday', '5': 'friday', '6': 'saturday' };

const defaultHours = (): Hours =>
  Object.fromEntries(DAYS.map((d) => [d, { open: '09:00', close: '17:00', closed: d === 'sunday' }])) as Hours;

/** The API stores hours with several historical key styles; normalise to full lowercase day names. */
function parseHours(raw: Store['operatingHours']): Hours {
  const hours = defaultHours();
  if (!raw) return hours;
  for (const [key, value] of Object.entries(raw)) {
    const k = key.toLowerCase();
    const day = NUMERIC_DAYS[k] ?? SHORT_DAYS[k] ?? (DAYS.includes(k as Day) ? (k as Day) : undefined);
    if (!day || typeof value !== 'object' || value === null) continue;
    const v = value as { open?: string; close?: string; closed?: boolean };
    hours[day] = { open: v.open ?? hours[day].open, close: v.close ?? hours[day].close, closed: !!v.closed };
  }
  return hours;
}

function toForm(s: Store): FormState {
  const form = { name: s.name, storeCode: s.storeCode ?? '', storeType: s.storeType ?? 'retail' } as FormState;
  for (const k of TEXT_FIELDS) form[k] = (s[k] as string | null) ?? '';
  for (const k of BOOL_FIELDS) form[k] = s[k] as boolean;
  return form;
}

interface SectionProps {
  title: string;
  description: string;
  dirty: boolean;
  saving: boolean;
  readOnly: boolean;
  onSave: () => void;
  onReset: () => void;
  children: ReactNode;
}

function Section({ title, description, dirty, saving, readOnly, onSave, onReset, children }: SectionProps) {
  return (
    <Card>
      <CardHeader title={title} description={description} />
      <CardContent>
        <div className="space-y-4">{children}</div>
        {!readOnly && <SectionFooter dirty={dirty} saving={saving} onDiscard={onReset} onSave={onSave} />}
      </CardContent>
    </Card>
  );
}

/** The store's cash rules as saved (settings.cashPolicy). Off by default. `varianceLimit` is money units, '' = no limit. */
function readCashPolicy(settings: Store['settings']): { blindCount: boolean; varianceLimit: string } {
  const raw = (settings as { cashPolicy?: { blindCount?: unknown; varianceLimit?: unknown } } | undefined)?.cashPolicy;
  return { blindCount: raw?.blindCount === true, varianceLimit: typeof raw?.varianceLimit === 'number' ? String(raw.varianceLimit) : '' };
}

/** What is wrong with the limit as typed, or null. Mirrors the API (0 to 1,000,000, two decimals). */
function limitProblem(raw: string): string | null {
  if (raw.trim() === '') return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return 'Enter an amount of 0 or more, or leave it empty for no limit.';
  if (n > 1_000_000) return 'That is more than the largest limit allowed (1,000,000).';
  if (!/^\d+(\.\d{1,2})?$/.test(raw.trim())) return 'Use at most two decimals.';
  return null;
}

/** Store cash-drawer rules. Saved on their own (settings JSON): selling needs an open drawer, blind counting, and a variance limit. */
function DrawerPolicy({ store, readOnly, onSaved }: { store: Store; readOnly: boolean; onSaved: (s: Store) => void }) {
  const { success, error: showError } = useToast();
  const saved = store.settings?.requireOpenDrawer === true;
  const savedCash = useMemo(() => readCashPolicy(store.settings), [store.settings]);
  const [value, setValue] = useState(saved);
  const [blind, setBlind] = useState(savedCash.blindCount);
  const [limit, setLimit] = useState(savedCash.varianceLimit);
  const [saving, setSaving] = useState(false);
  useEffect(() => { setValue(saved); setBlind(savedCash.blindCount); setLimit(savedCash.varianceLimit); }, [saved, savedCash]);
  const problem = limitProblem(limit);
  const dirty = value !== saved || blind !== savedCash.blindCount || limit.trim() !== savedCash.varianceLimit;
  const save = async () => {
    if (problem) return showError('Check the limit', problem);
    setSaving(true);
    try {
      const res = await storeApi.update(store.id, {
        settings: { requireOpenDrawer: value, cashPolicy: { blindCount: blind, varianceLimit: limit.trim() === '' ? null : Number(limit) } },
      });
      if (res.data?.store) onSaved(res.data.store);
      success('Cash drawer rules saved');
    } catch (err) {
      showError('Could not save', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };
  const discard = () => { setValue(saved); setBlind(savedCash.blindCount); setLimit(savedCash.varianceLimit); };
  return (
    <Card>
      <CardHeader title="Cash drawer" description="Control when this store's tills may sell and how drawers are counted" />
      <CardContent>
        <div className="space-y-3">
          <Toggle
            label="Require an open cash drawer to sell"
            hint="Cashiers must clock in and open a drawer first. A till that cannot reach the server keeps selling and syncs later."
            checked={value}
            disabled={readOnly}
            onChange={setValue}
          />
          <Toggle
            label="Count drawers blind"
            hint="Cashiers are not shown what the drawer should hold, or how far off their count is, so they cannot adjust it to match. Any difference is sent to a manager to approve. Managers still see everything."
            checked={blind}
            disabled={readOnly}
            onChange={setBlind}
          />
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-700 p-3">
            <Input
              id="cash-variance-limit"
              label="Manager approval above (optional)"
              inputMode="decimal"
              placeholder="No limit"
              value={limit}
              disabled={readOnly}
              onChange={(e) => setLimit(e.target.value.replace(/[^0-9.]/g, ''))}
              error={problem ?? undefined}
              helperText={problem ? undefined : `A drawer counted further off than this, over or short, must be approved by a manager with a note. ${blind ? 'With blind counting and no limit, any difference needs approval.' : 'Leave empty for no limit.'}`}
            />
          </div>
        </div>
        {!readOnly && <SectionFooter dirty={dirty} saving={saving} onDiscard={discard} onSave={save} />}
      </CardContent>
    </Card>
  );
}

/** The store's POS screen-lock policy as saved (settings.posLock). 0 = off / never. */
function readPosLock(settings: Store['settings']): { idle: number; valid: number } {
  const raw = (settings as { posLock?: { idleMinutes?: unknown; pinValidMinutes?: unknown } } | undefined)?.posLock;
  const whole = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(Math.floor(v), max) : 0);
  return { idle: whole(raw?.idleMinutes, 120), valid: whole(raw?.pinValidMinutes, 1440) };
}

/** A whole number of minutes between 1 and `max`, or what is wrong with what was typed. */
function minutesProblem(raw: string, max: number): string | null {
  if (!/^\d+$/.test(raw.trim()) || Number(raw) < 1 || Number(raw) > max) return `Enter a whole number of minutes from 1 to ${max}.`;
  return null;
}

/**
 * POS screen lock: tills lock themselves when idle, and a cashier opens one again with their own PIN. Saved on its own under
 * `settings.posLock`. Off by default. A till can be set stricter than this, never looser.
 */
function ScreenLockRules({ store, readOnly, onSaved }: { store: Store; readOnly: boolean; onSaved: (s: Store) => void }) {
  const { success, error: showError } = useToast();
  const saved = useMemo(() => readPosLock(store.settings), [store.settings]);
  const [idleOn, setIdleOn] = useState(saved.idle > 0);
  const [idle, setIdle] = useState(String(saved.idle || 5));
  const [validOn, setValidOn] = useState(saved.valid > 0);
  const [valid, setValid] = useState(String(saved.valid || 60));
  const [saving, setSaving] = useState(false);
  const reset = () => { setIdleOn(saved.idle > 0); setIdle(String(saved.idle || 5)); setValidOn(saved.valid > 0); setValid(String(saved.valid || 60)); };
  useEffect(reset, [saved]); // eslint-disable-line react-hooks/exhaustive-deps
  const idleProblem = idleOn ? minutesProblem(idle, 120) : null;
  const validProblem = validOn ? minutesProblem(valid, 1440) : null;
  const next = { idleMinutes: idleOn && !idleProblem ? Number(idle) : 0, pinValidMinutes: validOn && !validProblem ? Number(valid) : 0 };
  const dirty = next.idleMinutes !== saved.idle || next.pinValidMinutes !== saved.valid;
  const save = async () => {
    if (idleProblem || validProblem) return showError('Check the minutes', idleProblem ?? validProblem ?? '');
    setSaving(true);
    try {
      const res = await storeApi.update(store.id, { settings: { posLock: next } });
      if (res.data?.store) onSaved(res.data.store);
      success('Screen lock saved', next.idleMinutes ? `Tills lock after ${next.idleMinutes} minute${next.idleMinutes === 1 ? '' : 's'} without use` : 'Tills do not lock by themselves');
    } catch (err) {
      showError('Could not save', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Card>
      <CardHeader title="POS screen lock" description="Lock tills that are left alone. Each cashier opens their till again with their own PIN." />
      <CardContent>
        <div className="space-y-4">
          <Toggle
            label="Lock a till that has been idle"
            hint="The till locks itself after this long without use, never in the middle of a payment. The cart, shift and drawer are kept. Cashiers can lock sooner from the till, but never later."
            checked={idleOn}
            disabled={readOnly}
            onChange={setIdleOn}
          />
          {idleOn && (
            <Input id="lock-idle-minutes" label="Lock after (minutes)" inputMode="numeric" value={idle} disabled={readOnly}
              onChange={(e) => setIdle(e.target.value.replace(/\D/g, ''))} error={idleProblem ?? undefined}
              helperText={idleProblem ? undefined : 'A cashier needs a PIN for this to take effect on their till. They are asked to set one when they sign in.'} />
          )}
          <Toggle
            label="Ask for the password after a long lock"
            hint="A PIN is only a shortcut. After the till has been locked this long, the cashier must sign in with their password instead. A till with no network always accepts the PIN, so it can keep selling."
            checked={validOn}
            disabled={readOnly}
            onChange={setValidOn}
          />
          {validOn && (
            <Input id="lock-valid-minutes" label="A PIN works for (minutes)" inputMode="numeric" value={valid} disabled={readOnly}
              onChange={(e) => setValid(e.target.value.replace(/\D/g, ''))} error={validProblem ?? undefined} />
          )}
        </div>
        {!readOnly && <SectionFooter dirty={dirty} saving={saving} onDiscard={reset} onSave={save} />}
      </CardContent>
    </Card>
  );
}

/**
 * Store rule: who may clock in when. Saved on its own under `settings.shiftPolicy`. Off by default, so a store that never
 * turns it on behaves exactly as before.
 */
function ShiftRules({ store, readOnly, onSaved }: { store: Store; readOnly: boolean; onSaved: (s: Store) => void }) {
  const { success, error: showError } = useToast();
  const saved = useMemo(() => readShiftPolicy(store.settings), [store.settings]);
  const [v, setV] = useState<ShiftPolicy>(saved);
  const [saving, setSaving] = useState(false);
  const [pickIncomplete, setPickIncomplete] = useState(false);
  // Discarding remounts the approver picker (its radio is local state), so it follows the restored data. A save remounts it through its key.
  const [resetN, setResetN] = useState(0);
  useEffect(() => setV(saved), [saved]);
  const dirty = JSON.stringify(v) !== JSON.stringify(saved);
  const on = v.enforcement === 'on';
  const num = (raw: string, min: number, max: number, fallback: number) => {
    const n = Math.round(Number(raw));
    return Number.isFinite(n) && raw !== '' ? Math.min(max, Math.max(min, n)) : fallback;
  };

  const save = async () => {
    if (on && v.outsideShift === 'approval' && pickIncomplete) {
      showError('Choose who can approve', 'Pick at least one person, or choose Any manager.');
      return;
    }
    setSaving(true);
    try {
      const res = await storeApi.update(store.id, { settings: { shiftPolicy: v } });
      if (res.data?.store) onSaved(res.data.store);
      success('Shift rules saved', on ? 'Staff can only clock in on planned shifts' : 'Staff can clock in at any time');
    } catch (err) {
      showError('Could not save', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader title="Shift rules" description="Decide who may clock in, and when. Plan shifts on the Shifts page." />
      <CardContent>
        <div className="space-y-5">
          <Toggle
            label="Only allow clock-in on planned shifts"
            hint="Off: anyone can clock in at any time, as before. On: staff clock in during the shift planned for them."
            checked={on}
            disabled={readOnly}
            onChange={(c) => setV({ ...v, enforcement: c ? 'on' : 'off' })}
          />
          {on && (
            <div className="space-y-5 border-t border-neutral-200 dark:border-neutral-700 pt-5">
              <div>
                <label htmlFor="outside-shift" className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">When someone is not on a planned shift</label>
                <select id="outside-shift" disabled={readOnly} value={v.outsideShift} onChange={(e) => setV({ ...v, outsideShift: e.target.value as ShiftPolicy['outsideShift'] })}
                  className={selectClassName}>
                  <option value="block">Do not let them clock in</option>
                  <option value="approval">Let them ask a manager to approve</option>
                  <option value="allow">Let them clock in, and flag the shift</option>
                </select>
                <p className="mt-1 text-xs text-neutral-500">
                  {v.outsideShift === 'block' && 'They see the reason and when their next shift is.'}
                  {v.outsideShift === 'approval' && 'Someone you choose below decides on the Shifts page. An approval works once.'}
                  {v.outsideShift === 'allow' && 'The shift is marked "Outside schedule" so a manager can see it afterwards.'}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="early-min" className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Clock in up to (minutes) before a shift</label>
                  <input id="early-min" type="number" min={0} max={240} disabled={readOnly} value={v.earlyMinutes}
                    onChange={(e) => setV({ ...v, earlyMinutes: num(e.target.value, 0, 240, 0) })} className={selectClassName} />
                </div>
                {v.outsideShift === 'approval' && (
                  <div>
                    <label htmlFor="approval-min" className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">An approval stays valid for (minutes)</label>
                    <input id="approval-min" type="number" min={5} max={240} disabled={readOnly} value={v.approvalMinutes}
                      onChange={(e) => setV({ ...v, approvalMinutes: num(e.target.value, 5, 240, 15) })} className={selectClassName} />
                  </div>
                )}
              </div>
              {v.outsideShift === 'approval' && (
                <ApproverPicker key={`${resetN}:${saved.approverIds.join(',')}`} storeId={store.id} value={v.approverIds} readOnly={readOnly}
                  onChange={(ids) => setV((cur) => ({ ...cur, approverIds: ids }))} onIncomplete={setPickIncomplete} />
              )}
              <Toggle
                label="Managers can always clock in"
                hint="People who can review shifts skip the rule. Store owners always skip it. You can also exempt one person on the Users page."
                checked={v.managersExempt}
                disabled={readOnly}
                onChange={(c) => setV({ ...v, managersExempt: c })}
              />
            </div>
          )}
        </div>
        {!readOnly && <SectionFooter dirty={dirty} saving={saving} onDiscard={() => { setV(saved); setResetN((n) => n + 1); }} onSave={save} />}
      </CardContent>
    </Card>
  );
}

function Toggle({ label, hint, checked, disabled, onChange }: { label: string; hint?: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className={`flex items-start gap-3 rounded-xl border border-neutral-200 dark:border-neutral-700 p-3 ${disabled ? 'opacity-60' : 'cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-800/50'}`}>
      <input type="checkbox" className="mt-1 h-4 w-4 flex-shrink-0 rounded accent-primary-600" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <span className="block text-sm font-medium text-neutral-900 dark:text-white">{label}</span>
        {hint && <span className="block text-xs text-neutral-500">{hint}</span>}
      </span>
    </label>
  );
}

export default function StoreSettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { success, error: showError } = useToast();
  const canManage = useCanManage('stores.manage');
  const { moduleEnabled } = usePermissions();

  const [store, setStore] = useState<Store | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [hours, setHours] = useState<Hours>(defaultHours);
  const [taxRateId, setTaxRateId] = useState('');
  const [taxRates, setTaxRates] = useState<TaxRateListItem[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const { setStore: shareStore } = useStore();

  const hydrate = useCallback((s: Store) => {
    setStore(s);
    shareStore(s); // keep the sidebar / sales / prices pages in step with what was just saved
    setForm(toForm(s));
    setHours(parseHours(s.operatingHours));
    setTaxRateId(s.defaultTaxRateId ?? '');
    setErrors({});
  }, [shareStore]);

  useEffect(() => {
    let cancelled = false;
    storeApi.getById(id)
      .then((res) => { if (!cancelled && res.data?.store) hydrate(res.data.store); })
      .catch((err) => { if (!cancelled) setLoadError(getErrorMessage(err)); });
    taxRateApi.getAll({ limit: 100, isActive: true })
      .then((r) => { if (!cancelled) setTaxRates(r.data?.data ?? []); })
      .catch(() => undefined); // optional context
    return () => { cancelled = true; };
  }, [id, hydrate]);

  const initial = useMemo(() => (store ? toForm(store) : null), [store]);
  const initialHours = useMemo(() => (store ? parseHours(store.operatingHours) : null), [store]);

  if (loadError) {
    return (
      <div className="py-16 text-center">
        <p className="text-neutral-900 dark:text-white font-medium">Couldn&apos;t load this store</p>
        <p className="mt-1 text-sm text-neutral-500">{loadError}</p>
        <Link href={`/stores/${id}`}><Button className="mt-4" variant="outline">Back to store</Button></Link>
      </div>
    );
  }
  if (!store || !form || !initial || !initialHours) return <LoadingPage message="Loading settings..." />;

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((p) => (p ? { ...p, [key]: value } : p));
    if (errors[key]) setErrors((p) => { const n = { ...p }; delete n[key]; return n; });
  };

  const keysDirty = (keys: ReadonlyArray<keyof FormState>) => keys.some((k) => form[k] !== initial[k]);
  const hoursDirty = JSON.stringify(hours) !== JSON.stringify(initialHours);
  const resetKeys = (keys: ReadonlyArray<keyof FormState>) =>
    setForm((p) => (p ? ({ ...p, ...Object.fromEntries(keys.map((k) => [k, initial[k]])) } as FormState) : p));

  /** Sends only the changed keys; blank text becomes null so the field is actually cleared. */
  const saveKeys = async (section: string, keys: ReadonlyArray<keyof FormState>, extra?: () => Promise<void>) => {
    const payload: Record<string, unknown> = {};
    for (const k of keys) {
      if (form[k] === initial[k]) continue;
      const v = form[k];
      payload[k] = typeof v === 'string' ? (v.trim() === '' && k !== 'name' && k !== 'storeCode' ? null : v.trim()) : v;
    }
    if (Object.keys(payload).length === 0 && !extra) return;
    setSaving(section);
    try {
      let latest = store;
      if (Object.keys(payload).length) {
        const res = await storeApi.update(id, payload as UpdateStoreData);
        if (res.data?.store) latest = res.data.store;
      }
      if (extra) await extra();
      const fresh = await storeApi.getById(id).catch(() => null);
      hydrate(fresh?.data?.store ?? latest);
      success('Settings saved', `${section} updated`);
    } catch (err) {
      showError(`Could not save ${section.toLowerCase()}`, getErrorMessage(err));
    } finally {
      setSaving(null);
    }
  };

  const validate = (checks: Array<[string, boolean, string]>): boolean => {
    const next: Record<string, string> = {};
    for (const [key, bad, msg] of checks) if (bad) next[key] = msg;
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const GENERAL: ReadonlyArray<keyof FormState> = ['name', 'storeCode', 'storeType', 'displayName', 'description', 'website', 'currency', 'logoUrl'];
  const CONTACT: ReadonlyArray<keyof FormState> = ['email', 'phone', 'addressLine1', 'addressLine2', 'city', 'state', 'postalCode', 'country', 'timezone', 'managerName', 'managerEmail', 'managerPhone'];
  const SALES: ReadonlyArray<keyof FormState> = ['acceptsCash', 'acceptsCards', 'acceptsOnlinePayments', 'hasPickup', 'hasDelivery', 'hasCurbside', 'receiptPrefix', 'taxNumber', 'fiscalRegistrationNumber'];
  const INVENTORY: ReadonlyArray<keyof FormState> = ['trackInventory', 'allowNegativeInventory', 'isWarehouse'];
  const taxDirty = taxRateId !== (store.defaultTaxRateId ?? '');
  const readOnly = !canManage;
  const url = (v: string) => { try { new URL(v); return true; } catch { return false; } };
  const email = (v: string) => /^\S+@\S+\.\S+$/.test(v);

  const saveHours = async () => {
    const bad = DAYS.find((d) => {
      const h = hours[d];
      return !h.closed && (!/^\d{2}:\d{2}$/.test(h.open) || !/^\d{2}:\d{2}$/.test(h.close) || h.open >= h.close);
    });
    if (bad) { setErrors({ hours: `${bad[0].toUpperCase()}${bad.slice(1)}: closing time must be after opening time` }); return; }
    setErrors({});
    setSaving('Opening hours');
    try {
      const operatingHours = Object.fromEntries(DAYS.map((d) => [d, hours[d].closed ? { open: '00:00', close: '00:00', closed: true } : { open: hours[d].open, close: hours[d].close }]));
      const res = await storeApi.update(id, { operatingHours });
      hydrate(res.data?.store ?? store);
      success('Settings saved', 'Opening hours updated');
    } catch (err) {
      showError('Could not save opening hours', getErrorMessage(err));
    } finally {
      setSaving(null);
    }
  };

  const makeDefault = async () => {
    setSaving('Default store');
    try {
      await storeApi.setDefault(id);
      const fresh = await storeApi.getById(id);
      if (fresh.data?.store) hydrate(fresh.data.store);
      success('Default store changed', `${store.name} is now the default store`);
    } catch (err) {
      showError('Could not change default store', getErrorMessage(err));
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">Store Settings</h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            {store.name}{store.isDefault && <Badge variant="primary" size="sm" className="ml-2">Default</Badge>}
          </p>
        </div>
        <Link href={`/stores/${id}`}>
          <Button variant="outline" leftIcon={<ArrowLeft className="h-4 w-4" />}>Back to store</Button>
        </Link>
      </div>

      {readOnly && (
        <p role="status" className="rounded-xl bg-neutral-100 dark:bg-neutral-800 px-4 py-3 text-sm text-neutral-600 dark:text-neutral-300">
          You have view-only access. Ask a tenant owner, Admin or Manager to change store settings.
        </p>
      )}

      <fieldset disabled={readOnly || saving !== null} className="space-y-6 border-0 p-0 m-0 min-w-0">
        <Section title="General" description="Name, code and public details" dirty={keysDirty(GENERAL)} saving={saving === 'General'} readOnly={readOnly}
          onReset={() => { resetKeys(GENERAL); setErrors({}); }}
          onSave={() => validate([
            ['name', !form.name.trim(), 'Store name is required'],
            ['storeCode', !!form.storeCode && !/^[A-Z0-9_-]+$/.test(form.storeCode), 'Uppercase letters, numbers, hyphens and underscores only'],
            ['website', !!form.website && !url(form.website), 'Enter a full URL, e.g. https://example.com'],
          ]) && saveKeys('General', GENERAL)}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <ImageUpload
                label="Store logo"
                kind="stores"
                value={form.logoUrl}
                onChange={(url) => set('logoUrl', url ?? '')}
                error={errors.logoUrl}
                hint="Shown on the store page. JPG, PNG, GIF or WebP, up to 5 MB. Save changes to keep it."
              />
            </div>
            <Input label="Store name *" value={form.name} onChange={(e) => set('name', e.target.value)} error={errors.name} />
            <Input label="Display name" value={form.displayName} onChange={(e) => set('displayName', e.target.value)} helperText="Shown on receipts and the POS if different" />
            <Input label="Store code" value={form.storeCode} onChange={(e) => set('storeCode', e.target.value.toUpperCase())} error={errors.storeCode} />
            <Select label="Store type" value={form.storeType} onChange={(e) => set('storeType', e.target.value)}>
              {STORE_TYPES.map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
            </Select>
            <Select label="Currency" value={form.currency || 'USD'} onChange={(e) => set('currency', e.target.value)}
              helperText="All sales and store prices here use this currency. Locked once the store has sales or custom prices.">
              {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
            <div className="sm:col-span-2"><Input label="Website" value={form.website} onChange={(e) => set('website', e.target.value)} error={errors.website} placeholder="https://" /></div>
            <div className="sm:col-span-2">
              <label htmlFor="description" className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Description</label>
              <textarea id="description" rows={3} value={form.description} onChange={(e) => set('description', e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-sm text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 resize-y" />
            </div>
          </div>
        </Section>

        <Section title="Contact & location" description="Address, time zone and who runs the store" dirty={keysDirty(CONTACT)} saving={saving === 'Contact & location'} readOnly={readOnly}
          onReset={() => { resetKeys(CONTACT); setErrors({}); }}
          onSave={() => validate([
            ['email', !!form.email && !email(form.email), 'Enter a valid email'],
            ['managerEmail', !!form.managerEmail && !email(form.managerEmail), 'Enter a valid email'],
            ['country', !!form.country && form.country.length !== 2, '2-letter country code (e.g. US)'],
          ]) && saveKeys('Contact & location', CONTACT)}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Email" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} error={errors.email} />
            <Input label="Phone" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
            <div className="sm:col-span-2"><Input label="Address line 1" value={form.addressLine1} onChange={(e) => set('addressLine1', e.target.value)} /></div>
            <div className="sm:col-span-2"><Input label="Address line 2" value={form.addressLine2} onChange={(e) => set('addressLine2', e.target.value)} /></div>
            <Input label="City" value={form.city} onChange={(e) => set('city', e.target.value)} />
            <Input label="State / region" value={form.state} onChange={(e) => set('state', e.target.value)} />
            <Input label="Postal code" value={form.postalCode} onChange={(e) => set('postalCode', e.target.value)} />
            <Input label="Country (ISO code)" value={form.country} maxLength={2} onChange={(e) => set('country', e.target.value.toUpperCase())} error={errors.country} />
            <div className="sm:col-span-2">
              <TimeZoneSelect
                value={form.timezone}
                onChange={(z) => set('timezone', z)}
                helperText={form.timezone !== initial.timezone
                  ? 'Shifts and cash-ups already saved keep their times and dates, so they can look different in the new zone. Locked periods keep the old zone. Change this before real shifts are planned if you can.'
                  : 'Shifts, schedules, reports and cash-up days all use this zone.'}
              />
            </div>
            <Input label="Manager name" value={form.managerName} onChange={(e) => set('managerName', e.target.value)} />
            <Input label="Manager phone" value={form.managerPhone} onChange={(e) => set('managerPhone', e.target.value)} />
            <div className="sm:col-span-2"><Input label="Manager email" type="email" value={form.managerEmail} onChange={(e) => set('managerEmail', e.target.value)} error={errors.managerEmail} /></div>
          </div>
        </Section>

        <Section title="Opening hours" description="Shown on the store page and used by the POS" dirty={hoursDirty} saving={saving === 'Opening hours'} readOnly={readOnly}
          onReset={() => { setHours(initialHours); setErrors({}); }} onSave={saveHours}>
          <div className="space-y-2">
            {DAYS.map((d) => (
              <div key={d} className="grid grid-cols-[6rem_1fr] sm:grid-cols-[8rem_auto_1fr] items-center gap-3">
                <span className="text-sm font-medium capitalize text-neutral-900 dark:text-white">{d}</span>
                <label className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400">
                  <input type="checkbox" className="h-4 w-4 rounded accent-primary-600" checked={hours[d].closed} onChange={(e) => setHours((p) => ({ ...p, [d]: { ...p[d], closed: e.target.checked } }))} /> Closed
                </label>
                <div className={`flex items-center gap-2 col-span-2 sm:col-span-1 ${hours[d].closed ? 'opacity-40' : ''}`}>
                  <input type="time" aria-label={`${d} opens`} disabled={hours[d].closed} value={hours[d].open}
                    onChange={(e) => setHours((p) => ({ ...p, [d]: { ...p[d], open: e.target.value } }))}
                    className="min-w-0 flex-1 sm:flex-none px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-sm text-neutral-900 dark:text-white dark:[color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 disabled:cursor-not-allowed" />
                  <span className="text-neutral-400 flex-shrink-0">to</span>
                  <input type="time" aria-label={`${d} closes`} disabled={hours[d].closed} value={hours[d].close}
                    onChange={(e) => setHours((p) => ({ ...p, [d]: { ...p[d], close: e.target.value } }))}
                    className="min-w-0 flex-1 sm:flex-none px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-sm text-neutral-900 dark:text-white dark:[color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 disabled:cursor-not-allowed" />
                </div>
              </div>
            ))}
            {errors.hours && <p role="alert" className="text-sm text-error-500">{errors.hours}</p>}
          </div>
        </Section>

        <HolidayHours storeId={id} readOnly={readOnly} />

        <Section title="Sales & payments" description="Payment methods, fulfilment options, tax and receipts" dirty={keysDirty(SALES) || taxDirty} saving={saving === 'Sales & payments'} readOnly={readOnly}
          onReset={() => { resetKeys(SALES); setTaxRateId(store.defaultTaxRateId ?? ''); }}
          onSave={() => saveKeys('Sales & payments', SALES, taxDirty && taxRateId ? async () => { await storeApi.assignTaxRate(id, taxRateId); } : undefined)}>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Toggle label="Cash" checked={form.acceptsCash} onChange={(v) => set('acceptsCash', v)} />
            <Toggle label="Cards" checked={form.acceptsCards} onChange={(v) => set('acceptsCards', v)} />
            <Toggle label="Online payments" checked={form.acceptsOnlinePayments} onChange={(v) => set('acceptsOnlinePayments', v)} />
            <Toggle label="Pickup" checked={form.hasPickup} onChange={(v) => set('hasPickup', v)} />
            <Toggle label="Delivery" checked={form.hasDelivery} onChange={(v) => set('hasDelivery', v)} />
            <Toggle label="Curbside" checked={form.hasCurbside} onChange={(v) => set('hasCurbside', v)} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select label="Default tax rate" value={taxRateId} onChange={(e) => setTaxRateId(e.target.value)}
              helperText={store.defaultTaxRateId ? 'A tax rate can be replaced but not removed here' : 'Applied to sales at this store'}>
              {!store.defaultTaxRateId && <option value="">None</option>}
              {taxRates.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.ratePercent}%)</option>)}
              {store.defaultTaxRateId && !taxRates.some((t) => t.id === store.defaultTaxRateId) && <option value={store.defaultTaxRateId}>(current — inactive)</option>}
            </Select>
            <Input label="Receipt prefix" value={form.receiptPrefix} onChange={(e) => set('receiptPrefix', e.target.value)} maxLength={20} />
            <Input label="Tax number" value={form.taxNumber} onChange={(e) => set('taxNumber', e.target.value)} />
            <Input label="Fiscal registration number" value={form.fiscalRegistrationNumber} onChange={(e) => set('fiscalRegistrationNumber', e.target.value)} />
          </div>
        </Section>

        {/* The rule needs the Shifts & cash drawer module: without it there is no way to open a drawer */}
        {moduleEnabled('shifts') && <DrawerPolicy store={store} readOnly={readOnly} onSaved={hydrate} />}
        {moduleEnabled('shifts') && <ShiftRules store={store} readOnly={readOnly} onSaved={hydrate} />}

        <ScreenLockRules store={store} readOnly={readOnly} onSaved={hydrate} />

        <BillFormatSettings store={store} currency={store.currency ?? 'USD'} readOnly={readOnly} onSaved={hydrate} />

        <Section title="Inventory" description="How stock is tracked at this location" dirty={keysDirty(INVENTORY)} saving={saving === 'Inventory'} readOnly={readOnly}
          onReset={() => resetKeys(INVENTORY)} onSave={() => saveKeys('Inventory', INVENTORY)}>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Toggle label="Track inventory" hint="Deduct stock on every sale" checked={form.trackInventory} onChange={(v) => set('trackInventory', v)} />
            <Toggle label="Allow negative stock" hint="Let sales go through when stock is 0" checked={form.allowNegativeInventory} onChange={(v) => set('allowNegativeInventory', v)} />
            <Toggle label="Warehouse" hint="Stores stock but doesn't sell" checked={form.isWarehouse} onChange={(v) => set('isWarehouse', v)} />
          </div>
        </Section>

        <Card>
          <CardHeader title="Default store" description="The store used when none is chosen, e.g. at login on the POS" />
          <CardContent>
            {store.isDefault ? (
              <p className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400"><Star className="h-4 w-4 text-warning-500 fill-warning-500" /> This is your default store. Make another store the default to change it.</p>
            ) : (
              <Button variant="outline" onClick={makeDefault} isLoading={saving === 'Default store'} leftIcon={<Star className="h-4 w-4" />} disabled={readOnly}>Make this the default store</Button>
            )}
          </CardContent>
        </Card>
      </fieldset>
    </div>
  );
}
