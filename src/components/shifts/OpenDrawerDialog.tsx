'use client';

import { useCallback, useEffect, useState } from 'react';
import { ArrowRightLeft } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { formatMoney } from '@/lib/currency';
import { getErrorMessage } from '@/lib/api/index';
import { shiftApi, type CashMovementRow, type DrawerRow, type ShiftRow } from '@/lib/api/shifts';

const TYPE_LABEL: Record<CashMovementRow['type'], string> = { pay_in: 'Pay in', pay_out: 'Pay out', drop: 'Drop to safe' };
const money = (cents: number, currency: string) => formatMoney((cents / 100).toFixed(2), currency);

/** "12", "12.5" or "12.50" to cents, or null when it is not an amount with at most two decimals. */
const parseCents = (raw: string): number | null => {
  const v = raw.trim();
  return /^\d{1,9}(\.\d{1,2})?$/.test(v) ? Math.round(Number(v) * 100) : null;
};

/**
 * What a manager can do with a drawer that is still open: take back a wrong cash movement, or hand the till to the next cashier
 * (count it, close it, and open it again for them with that count).
 */
export function OpenDrawerDialog({ storeId, drawer, onClose, onChanged }: { storeId: string; drawer: DrawerRow | null; onClose: () => void; onChanged: () => void }) {
  const { success, error: showError } = useToast();
  const [movements, setMovements] = useState<CashMovementRow[]>([]);
  const [voidingId, setVoidingId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [cashiers, setCashiers] = useState<ShiftRow[]>([]);
  const [toUserId, setToUserId] = useState('');
  const [counted, setCounted] = useState('');
  const [explanation, setExplanation] = useState('');
  const [busy, setBusy] = useState(false);

  const loadMovements = useCallback(async () => {
    if (!drawer) return;
    try { setMovements((await shiftApi.listMovements(storeId, drawer.id)).data?.movements ?? []); } catch { /* the list is a convenience */ }
  }, [drawer, storeId]);

  const drawerId = drawer?.id ?? null;
  // Start fresh for each drawer. Keyed on the id, not the row, so a refresh of the figures does not wipe what is being typed.
  useEffect(() => {
    setMovements([]); setVoidingId(null); setReason(''); setToUserId(''); setCounted(''); setExplanation('');
    if (!drawerId) return;
    let live = true;
    shiftApi.listMovements(storeId, drawerId).then((r) => { if (live) setMovements(r.data?.movements ?? []); }).catch(() => undefined);
    shiftApi.listShifts(storeId, { limit: 100, status: 'active' }).then((r) => { if (live) setCashiers(r.data?.data ?? []); }).catch(() => undefined);
    return () => { live = false; };
  }, [drawerId, storeId]);

  if (!drawer) return <Modal isOpen={false} onClose={onClose} title="Open drawer">{null}</Modal>;
  const cur = drawer.currency;
  const expectedC = drawer.expectedCash === null ? null : Math.round(Number(drawer.expectedCash) * 100);
  const countedC = parseCents(counted);
  const diff = expectedC === null || countedC === null ? null : countedC - expectedC;
  const countProblem = counted.trim() !== '' && countedC === null ? 'Enter an amount with at most two decimals' : null;
  const others = cashiers.filter((s) => s.cashierName !== drawer.cashierName);
  const canHand = !busy && !!toUserId && countedC !== null && (diff === null || diff === 0 || explanation.trim().length > 0);

  const doVoid = async (m: CashMovementRow) => {
    setBusy(true);
    try {
      await shiftApi.voidMovement(storeId, drawer.id, m.id, reason.trim());
      success('Cash movement voided', `${TYPE_LABEL[m.type]} of ${money(m.amountInCents, cur)}`);
      setVoidingId(null); setReason('');
      await loadMovements();
      onChanged();
    } catch (err) {
      showError('Could not void', getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const doHandoff = async () => {
    if (!canHand || countedC === null) return;
    setBusy(true);
    try {
      await shiftApi.handoff(storeId, drawer.id, { toUserId, countedCash: countedC / 100, varianceExplanation: explanation.trim() || undefined });
      success('Drawer handed over', `${drawer.sessionNumber} is counted and closed; the next cashier has it open`);
      onChanged();
      onClose();
    } catch (err) {
      showError('Could not hand over', getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Open drawer"
      description={`${drawer.sessionNumber} · ${drawer.cashierName ?? 'Cashier'} · ${drawer.registerId}`}
      footer={<div className="flex justify-end"><Button variant="outline" onClick={onClose} disabled={busy}>Close</Button></div>}
    >
      <div className="space-y-6 text-sm">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
          <dt className="text-neutral-500">Opening float</dt><dd className="text-right tabular-nums">{formatMoney(drawer.openingFloat, cur)}</dd>
          <dt className="text-neutral-500">Should be in the drawer now</dt><dd className="text-right tabular-nums font-semibold">{drawer.expectedCash === null ? '—' : formatMoney(drawer.expectedCash, cur)}</dd>
        </dl>

        <div>
          <p className="text-xs font-medium text-neutral-500 mb-1">Cash in and out</p>
          {movements.length === 0 ? <p className="text-neutral-500">None yet.</p> : (
            <ul className="divide-y divide-neutral-100 dark:divide-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-700">
              {movements.map((m) => (
                <li key={m.id} className="px-3 py-2">
                  <div className="flex items-start justify-between gap-3">
                    <span className={m.voidedAt ? 'text-neutral-400 line-through' : ''}>
                      <span className="font-medium">{TYPE_LABEL[m.type]}</span>
                      <span className="block text-xs">{m.reason} · {m.createdByName ?? '—'}</span>
                    </span>
                    <span className="flex items-center gap-3">
                      <span className={`tabular-nums ${m.voidedAt ? 'text-neutral-400 line-through' : ''}`}>{m.type === 'pay_in' ? '+' : '−'}{money(m.amountInCents, cur)}</span>
                      {!m.voidedAt && voidingId !== m.id && <Button variant="outline" size="sm" onClick={() => { setVoidingId(m.id); setReason(''); }}>Void</Button>}
                    </span>
                  </div>
                  {m.voidedAt && <p className="text-xs text-neutral-500 mt-1">Voided: {m.voidReason}</p>}
                  {voidingId === m.id && (
                    <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-end">
                      <div className="flex-1"><Input id={`void-reason-${m.id}`} label="Why take this back?" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} /></div>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={() => setVoidingId(null)} disabled={busy}>Cancel</Button>
                        <Button size="sm" onClick={() => void doVoid(m)} disabled={busy || reason.trim().length < 5}>Void it</Button>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-neutral-500 mt-1">A voided entry stays on record but no longer counts. A pay in cannot be taken back once its cash has gone out.</p>
        </div>

        <div className="rounded-xl border border-neutral-200 dark:border-neutral-700 p-4 space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">Hand the till to another cashier</h3>
            <p className="text-xs text-neutral-500">Count the cash. This drawer closes with that count and the next cashier gets the same till opened with it. They must be clocked in here.</p>
          </div>
          {others.length === 0 ? (
            <p className="text-neutral-500">No other cashier is clocked in at this store.</p>
          ) : (
            <>
              <Select id="handoff-to" aria-label="Hand over to" value={toUserId} onChange={(e) => setToUserId(e.target.value)}>
                <option value="">Choose the next cashier</option>
                {others.map((s) => <option key={s.id} value={s.cashierId}>{s.cashierName ?? 'Cashier'}</option>)}
              </Select>
              <Input id="handoff-count" label="Cash counted in the drawer" inputMode="decimal" value={counted} onChange={(e) => setCounted(e.target.value.replace(/[^0-9.]/g, ''))} error={countProblem ?? undefined} />
              {diff !== null && diff !== 0 && (
                <>
                  <p role="status" className="rounded-xl bg-warning-500/15 px-4 py-3 text-warning-600">{diff < 0 ? 'Short' : 'Over'} by {money(Math.abs(diff), cur)}. Say why.</p>
                  <div>
                    <label htmlFor="handoff-why" className="block text-xs font-medium text-neutral-500 mb-1">Why the difference (required)</label>
                    <textarea id="handoff-why" rows={2} value={explanation} maxLength={1000} onChange={(e) => setExplanation(e.target.value)}
                      className="w-full rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm text-neutral-900 dark:text-white" />
                  </div>
                </>
              )}
              <div className="flex justify-end">
                <Button onClick={() => void doHandoff()} disabled={!canHand}><ArrowRightLeft className="h-4 w-4 mr-2" />{busy ? 'Saving…' : 'Hand over'}</Button>
              </div>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
