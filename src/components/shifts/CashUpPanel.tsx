'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Lock, RotateCcw } from 'lucide-react';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { TableSkeleton } from '@/components/ui/Loading';
import { useToast } from '@/components/ui/Toast';
import { useStore } from '@/context/StoreContext';
import { formatMoney } from '@/lib/currency';
import { getErrorMessage } from '@/lib/api/index';
import { cashUpApi, type CashUpDay, type CashUpListItem, type CashUpRecord, type CashUpState } from '@/lib/api/shifts';
import { addDays, dayLabel, todayIn } from '@/lib/shiftTime';

const TH = 'px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500';
const TD = 'px-4 py-3 text-sm tabular-nums whitespace-nowrap';

const STATE: Record<CashUpState, { label: string; variant: BadgeVariant }> = {
  ready: { label: 'Ready to cash up', variant: 'info' },
  open_drawers: { label: 'Drawers open', variant: 'warning' },
  needs_approval: { label: 'Needs approval', variant: 'error' },
  closed: { label: 'Cashed up', variant: 'success' },
  stale: { label: 'Changed since', variant: 'warning' },
};

/** Cents to the string formatMoney takes. */
const money = (cents: number, currency: string | null | undefined) => formatMoney((cents / 100).toFixed(2), currency ?? 'USD');
const tone = (cents: number) => (cents === 0 ? 'text-neutral-500' : cents < 0 ? 'text-error-600' : 'text-warning-600');
const signed = (cents: number, currency: string | null | undefined) => `${cents > 0 ? '+' : ''}${money(cents, currency)}`;

/** "12" or "12.5" or "12.50" to cents, or null when it is not an amount with at most two decimals. */
const parseCents = (raw: string): number | null => {
  const v = raw.trim();
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(v)) return null;
  return Math.round(Number(v) * 100);
};
const plain = (cents: number) => (cents / 100).toFixed(2);

function Stat({ label, value, hint, className = '' }: { label: string; value: string; hint?: string; className?: string }) {
  return (
    <div className="rounded-xl border border-neutral-200 dark:border-neutral-700 px-4 py-3">
      <p className="text-xs text-neutral-500">{label}</p>
      <p className={`text-lg font-semibold tabular-nums text-neutral-900 dark:text-white ${className}`}>{value}</p>
      {hint && <p className="text-xs text-neutral-500">{hint}</p>}
    </div>
  );
}

/** Asking for the two numbers that close the day, with the difference shown as it is typed. */
function CloseForm({ storeId, day, onClosed }: { storeId: string; day: CashUpDay; onClosed: () => void }) {
  const { success, error: showError } = useToast();
  const cur = day.currency;
  const [floatKept, setFloatKept] = useState(plain(day.suggested.floatKeptInCents));
  const [banked, setBanked] = useState(plain(day.suggested.expectedBankingInCents));
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const floatC = parseCents(floatKept);
  const bankedC = parseCents(banked);
  const onHand = day.suggested.cashOnHandInCents;
  const expected = floatC === null ? null : onHand - floatC;
  const variance = expected === null || bankedC === null ? null : bankedC - expected;
  const floatProblem = floatKept.trim() !== '' && floatC === null ? 'Enter an amount with at most two decimals' : floatC !== null && floatC > onHand ? 'More than the cash on hand' : null;
  const bankedProblem = banked.trim() !== '' && bankedC === null ? 'Enter an amount with at most two decimals' : null;
  const needsNote = variance !== null && variance !== 0;
  const noteOk = !needsNote || note.trim().length >= 5;
  const canSubmit = !busy && floatC !== null && bankedC !== null && !floatProblem && noteOk && day.canClose;

  const submit = async () => {
    if (!canSubmit || floatC === null || bankedC === null) return;
    setBusy(true);
    try {
      await cashUpApi.close(storeId, { date: day.date, banked: bankedC / 100, floatKept: floatC / 100, depositReference: reference.trim() || undefined, note: note.trim() || undefined });
      success('Day cashed up', dayLabel(day.date));
      onClosed();
    } catch (err) {
      showError('Could not cash up', getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-neutral-200 dark:border-neutral-700 p-4 space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">Bank the cash</h3>
        <p className="text-xs text-neutral-500">
          Cash on hand is {money(onHand, cur)}: {money(day.totals.countedCashInCents, cur)} counted in the drawers plus {money(day.totals.dropInCents, cur)} dropped to the safe.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input id="cashup-float" label="Float kept for tomorrow" inputMode="decimal" value={floatKept} onChange={(e) => setFloatKept(e.target.value.replace(/[^0-9.]/g, ''))} error={floatProblem ?? undefined} helperText={floatProblem ? undefined : "Starts as today's opening floats"} />
        <Input id="cashup-banked" label="Amount taken to the bank" inputMode="decimal" value={banked} onChange={(e) => setBanked(e.target.value.replace(/[^0-9.]/g, ''))} error={bankedProblem ?? undefined} helperText={bankedProblem ? undefined : expected === null ? undefined : `Expected ${money(expected, cur)}`} />
      </div>
      {variance !== null && (
        <p role="status" className={`rounded-xl px-4 py-3 text-sm ${variance === 0 ? 'bg-success-500/15 text-success-600' : 'bg-warning-500/15 text-warning-600'}`}>
          {variance === 0 ? 'Everything counted is banked or kept as the float.' : `${variance < 0 ? 'Short' : 'Over'} by ${money(Math.abs(variance), cur)}. Say why below.`}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Input id="cashup-ref" label="Deposit slip or reference (optional)" value={reference} maxLength={100} onChange={(e) => setReference(e.target.value)} />
        <div>
          <label htmlFor="cashup-note" className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">{needsNote ? 'Why the difference (required)' : 'Note (optional)'}</label>
          <textarea id="cashup-note" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)}
            className="w-full rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm text-neutral-900 dark:text-white" />
        </div>
      </div>
      <div className="flex justify-end">
        <Button onClick={submit} disabled={!canSubmit}><Lock className="h-4 w-4 mr-2" />{busy ? 'Saving…' : 'Cash up this day'}</Button>
      </div>
    </div>
  );
}

function ClosedCard({ record, canClose, onReopen }: { record: CashUpRecord; canClose: boolean; onReopen: () => void }) {
  const cur = record.currency;
  return (
    <div className="rounded-xl border border-neutral-200 dark:border-neutral-700 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">Cashed up <span className="font-normal text-neutral-500">· {new Date(record.closedAt).toLocaleString()}</span></h3>
        {canClose && <Button variant="outline" size="sm" onClick={onReopen}><RotateCcw className="h-4 w-4 mr-2" />Reopen</Button>}
      </div>
      {record.stale && (
        <p role="alert" className="rounded-xl bg-warning-500/15 px-4 py-3 text-sm text-warning-600">
          This day changed after it was cashed up: {record.staleReasons.join('; ')}. {canClose ? 'Reopen it and cash it up again to include the change.' : 'Ask someone who can reopen it.'}
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-4">
        <Stat label="Banked" value={money(record.bankedInCents, cur)} />
        <Stat label="Expected" value={money(record.expectedBankingInCents, cur)} />
        <Stat label="Difference" value={signed(record.bankingVarianceInCents, cur)} className={tone(record.bankingVarianceInCents)} />
        <Stat label="Float kept" value={money(record.floatKeptInCents, cur)} />
      </div>
      {(record.depositReference || record.note) && (
        <dl className="text-sm space-y-1">
          {record.depositReference && <div className="flex gap-2"><dt className="text-neutral-500">Reference</dt><dd>{record.depositReference}</dd></div>}
          {record.note && <div className="flex gap-2"><dt className="text-neutral-500">Note</dt><dd>{record.note}</dd></div>}
        </dl>
      )}
    </div>
  );
}

export function CashUpPanel({ storeId, canClose, refreshKey = 0 }: { storeId: string; canClose: boolean; refreshKey?: number }) {
  const { error: showError, success } = useToast();
  const { store } = useStore();
  const today = useMemo(() => todayIn(store?.timezone ?? 'UTC'), [store?.timezone]);
  const [date, setDate] = useState(today);
  const [days, setDays] = useState<CashUpListItem[]>([]);
  const [day, setDay] = useState<CashUpDay | null>(null);
  const [loading, setLoading] = useState(true);
  const [reopening, setReopening] = useState<CashUpRecord | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [list, one] = await Promise.all([cashUpApi.list(storeId, { from: addDays(today, -29), to: today }), cashUpApi.day(storeId, date)]);
      setDays(list.data?.days ?? []);
      setDay(one.data ?? null);
    } catch (err) {
      showError('Could not load the cash-up', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [storeId, date, today, showError]);

  useEffect(() => { setLoading(true); void load(); }, [load, refreshKey]);

  const reopen = async () => {
    if (!reopening) return;
    setBusy(true);
    try {
      await cashUpApi.reopen(storeId, reopening.id, reason.trim());
      success('Cash-up reopened', dayLabel(reopening.date));
      setReopening(null); setReason('');
      await load();
    } catch (err) {
      showError('Could not reopen', getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const cur = day?.currency ?? null;
  const t = day?.totals;
  const b = day?.blockers;

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-44">
          <Input id="cashup-day" label="Day" type="date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </div>
        {date !== today && <Button variant="outline" size="sm" onClick={() => setDate(today)}>Today</Button>}
        <p className="text-xs text-neutral-500 pb-2">A drawer belongs to the day it was opened, in this store&apos;s time zone.</p>
      </div>

      {days.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full" aria-label="Recent days">
            <thead><tr className="border-b border-neutral-200 dark:border-neutral-700"><th className={TH}>Day</th><th className={TH}>Status</th><th className={`${TH} text-right`}>Drawers</th><th className={`${TH} text-right`}>Banked</th><th className={`${TH} text-right`}>Difference</th></tr></thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-700">
              {days.map((d) => {
                const st = STATE[d.state];
                return (
                  <tr key={d.date} onClick={() => setDate(d.date)} className={`cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-800/50 ${d.date === date ? 'bg-primary-50/60 dark:bg-primary-500/10' : ''}`} aria-selected={d.date === date}>
                    <td className={`${TD} font-medium`}>{dayLabel(d.date)}</td>
                    <td className="px-4 py-3 whitespace-nowrap"><Badge variant={st.variant} size="sm">{st.label}</Badge></td>
                    <td className={`${TD} text-right`}>{d.drawers}</td>
                    <td className={`${TD} text-right`}>{d.bankedInCents === null ? '—' : money(d.bankedInCents, cur)}</td>
                    <td className={`${TD} text-right ${d.bankingVarianceInCents === null ? 'text-neutral-500' : tone(d.bankingVarianceInCents)}`}>{d.bankingVarianceInCents === null ? '—' : signed(d.bankingVarianceInCents, cur)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {loading ? <TableSkeleton rows={4} columns={6} /> : !day ? null : (
        <div className="space-y-5">
          <h2 className="text-base font-semibold text-neutral-900 dark:text-white">{dayLabel(day.date)}</h2>

          {day.drawers.length === 0 ? (
            <p className="rounded-xl bg-neutral-50 dark:bg-neutral-800 px-4 py-6 text-center text-sm text-neutral-500">No cash drawer was opened on this day, so there is nothing to cash up.</p>
          ) : (
            <>
              {t && (
                <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
                  <Stat label="Cash sales" value={money(t.cashSalesInCents, cur)} hint="after cash refunds" />
                  <Stat label="Card sales" value={money(t.cardInCents, cur)} />
                  <Stat label="Counted in drawers" value={money(t.countedCashInCents, cur)} hint={`expected ${money(t.expectedCashInCents, cur)}`} />
                  <Stat label="Drawer difference" value={signed(t.cashVarianceInCents, cur)} className={tone(t.cashVarianceInCents)} />
                  <Stat label="Opening floats" value={money(t.openingFloatInCents, cur)} />
                  <Stat label="Cash added" value={money(t.payInInCents, cur)} />
                  <Stat label="Paid out" value={money(t.payOutInCents, cur)} />
                  <Stat label="Dropped to safe" value={money(t.dropInCents, cur)} />
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full" aria-label="Drawers of the day">
                  <thead><tr className="border-b border-neutral-200 dark:border-neutral-700"><th className={TH}>Drawer</th><th className={TH}>Cashier</th><th className={`${TH} text-right`}>Float</th><th className={`${TH} text-right`}>Expected</th><th className={`${TH} text-right`}>Counted</th><th className={`${TH} text-right`}>Difference</th><th className={TH}>Status</th></tr></thead>
                  <tbody className="divide-y divide-neutral-200 dark:divide-neutral-700">
                    {day.drawers.map((d) => {
                      const finished = d.status === 'closed' || d.status === 'reconciled';
                      return (
                        <tr key={d.id}>
                          <td className={TD}>{d.sessionNumber}<span className="block text-xs text-neutral-500">{d.registerId}</span>{d.handoffFromId && day.drawers.some((x) => x.id === d.handoffFromId) && <span className="block text-xs text-info-600">Took over from {day.drawers.find((x) => x.id === d.handoffFromId)?.sessionNumber}</span>}</td>
                          <td className="px-4 py-3 text-sm">{d.cashierName ?? '—'}</td>
                          <td className={`${TD} text-right`}>{money(d.openingFloatInCents, d.currency)}</td>
                          <td className={`${TD} text-right`}>{finished ? money(d.expectedCashInCents, d.currency) : '—'}</td>
                          <td className={`${TD} text-right`}>{finished ? money(d.countedCashInCents, d.currency) : '—'}</td>
                          <td className={`${TD} text-right ${finished ? tone(d.cashVarianceInCents) : 'text-neutral-500'}`}>{finished ? signed(d.cashVarianceInCents, d.currency) : '—'}</td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            {d.status === 'open' || d.status === 'closing' ? <Badge variant="info" size="sm">Open</Badge>
                              : d.status === 'closed' && d.needsApproval ? <Badge variant="error" size="sm">Needs approval</Badge>
                              : d.status === 'closed' ? <Badge variant="warning" size="sm">Not reviewed</Badge>
                              : <Badge variant="success" size="sm">Reconciled</Badge>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {day.cashUp ? (
            <ClosedCard record={day.cashUp} canClose={canClose} onReopen={() => { setReopening(day.cashUp); setReason(''); }} />
          ) : day.drawers.length > 0 && (
            <>
              {(b && (b.open > 0 || b.unapproved > 0)) || day.mixedCurrency ? (
                <ul role="alert" className="rounded-xl bg-warning-500/15 px-4 py-3 text-sm text-warning-600 space-y-1">
                  {b && b.open > 0 && <li>{b.open} cash drawer{b.open === 1 ? ' is' : 's are'} still open. Count and close {b.open === 1 ? 'it' : 'them'} first.</li>}
                  {b && b.unapproved > 0 && <li>{b.unapproved} drawer{b.unapproved === 1 ? ' needs' : 's need'} a manager&apos;s approval first. Find {b.unapproved === 1 ? 'it' : 'them'} on the Cash drawers tab.</li>}
                  {day.mixedCurrency && <li>This day has drawers in more than one currency, so it cannot be added up.</li>}
                </ul>
              ) : null}
              {b && b.unreviewed > 0 && b.open === 0 && b.unapproved === 0 && (
                <p className="text-xs text-neutral-500">{b.unreviewed} drawer{b.unreviewed === 1 ? ' has' : 's have'} not been reviewed yet. You can still cash up the day.</p>
              )}
              {canClose && day.canClose && <CloseForm key={day.date} storeId={storeId} day={day} onClosed={() => void load()} />}
              {!canClose && day.canClose && <p className="text-sm text-neutral-500">This day is ready. A manager who can cash up days has to close it.</p>}
            </>
          )}

          {day.history.length > 0 && (
            <div>
              <h3 className="text-xs font-medium text-neutral-500 mb-1">Earlier cash-ups of this day</h3>
              <ul className="divide-y divide-neutral-100 dark:divide-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-700 text-sm">
                {day.history.map((h) => (
                  <li key={h.id} className="px-3 py-2">
                    Banked {money(h.bankedInCents, h.currency)} ({signed(h.bankingVarianceInCents, h.currency)}), cashed up {new Date(h.closedAt).toLocaleString()}
                    <span className="block text-xs text-neutral-500">Reopened {h.reopenedAt ? new Date(h.reopenedAt).toLocaleString() : ''}: {h.reopenReason}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <Modal
        isOpen={!!reopening}
        onClose={() => setReopening(null)}
        title="Reopen this cash-up"
        description={reopening ? dayLabel(reopening.date) : undefined}
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setReopening(null)} disabled={busy}>Cancel</Button>
            <Button onClick={reopen} disabled={busy || reason.trim().length < 5}>{busy ? 'Saving…' : 'Reopen'}</Button>
          </div>
        }
      >
        <div className="space-y-3 text-sm">
          <p className="text-neutral-600 dark:text-neutral-300">The figures it showed stay on record. You can cash the day up again afterwards.</p>
          <div>
            <label htmlFor="reopen-reason" className="block text-xs font-medium text-neutral-500 mb-1">Why (required, at least 5 characters)</label>
            <textarea id="reopen-reason" rows={3} value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm text-neutral-900 dark:text-white" />
          </div>
        </div>
      </Modal>
    </div>
  );
}
