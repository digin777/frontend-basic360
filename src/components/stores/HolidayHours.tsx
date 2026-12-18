'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarOff, Clock, Pencil, Plus, Trash2, X } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { getErrorMessage } from '@/lib/api/index';
import { storeHoursApi, type HoursException, type HoursKind, type HoursRange, type RosterEffect } from '@/lib/api/storeHours';
import { describeRosterEffect, formatDateRange, rangesProblem, toInput } from '@/lib/storeHours';

const TIME = 'min-w-0 flex-1 px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-sm text-neutral-900 dark:text-white dark:[color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-primary-500/40';
const MAX_RANGES = 4;

interface Draft { id: string | null; kind: HoursKind; startDate: string; endDate: string; ranges: HoursRange[]; name: string; note: string; repeatYears: number; repeating: 'remove' | 'keep' }

const blank = (today: string): Draft => ({ id: null, kind: 'closed', startDate: today, endDate: today, ranges: [{ open: '10:00', close: '14:00' }], name: '', note: '', repeatYears: 0, repeating: 'remove' });
const fromEntry = (e: HoursException): Draft => ({
  id: e.id, kind: e.kind, startDate: e.startDate, endDate: e.endDate, ranges: e.ranges.length ? e.ranges : [{ open: '10:00', close: '14:00' }], name: e.name ?? '', note: e.note ?? '', repeatYears: 0, repeating: 'remove',
});

/** Holidays and special hours for one store: days it is closed, or opens on different hours than usual. */
export function HolidayHours({ storeId, readOnly }: { storeId: string; readOnly: boolean }) {
  const { success, error: showError } = useToast();
  const [scope, setScope] = useState<'upcoming' | 'past'>('upcoming');
  const [data, setData] = useState<{ exceptions: HoursException[]; total: number; today: string; timezone: string } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [preview, setPreview] = useState<RosterEffect | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [toDelete, setToDelete] = useState<HoursException | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await storeHoursApi.list(storeId, { scope, limit: 100 });
      setData(r.data ?? null); setLoadError(null);
    } catch (e) { setLoadError(getErrorMessage(e)); }
  }, [storeId, scope]);
  useEffect(() => { void load(); }, [load]);

  const today = data?.today ?? new Date().toISOString().slice(0, 10);
  const closeDialog = () => { setDraft(null); setProblem(null); setPreview(null); setSkipped([]); };

  const body = useMemo(() => {
    if (!draft) return null;
    return {
      startDate: draft.startDate, endDate: draft.endDate || draft.startDate, kind: draft.kind, ranges: draft.kind === 'special' ? draft.ranges : undefined,
      name: draft.name.trim() || null, note: draft.note.trim() || null, repeating: draft.repeating,
    };
  }, [draft]);

  /** What is wrong with the form, before asking the server. */
  const localProblem = useMemo(() => {
    if (!draft) return null;
    if (!draft.startDate) return 'Pick the first day';
    if ((draft.endDate || draft.startDate) < draft.startDate) return 'The last day cannot be before the first day';
    return draft.kind === 'special' ? rangesProblem(draft.ranges) : null;
  }, [draft]);

  // Show what saving would do to the planned shifts, whenever the form is valid and the days or kind change.
  useEffect(() => {
    if (!draft || localProblem || !body || readOnly) { setPreview(null); return; }
    let live = true;
    setPreviewing(true);
    const t = setTimeout(async () => {
      try {
        const r = draft.id
          ? await storeHoursApi.update(storeId, draft.id, { ...body, dryRun: true })
          : await storeHoursApi.create(storeId, { ...body, repeatYears: draft.repeatYears, dryRun: true });
        if (live) { setPreview(r.data?.roster ?? null); setProblem(null); }
      } catch (e) { if (live) { setPreview(null); setProblem(getErrorMessage(e)); } }
      finally { if (live) setPreviewing(false); }
    }, 350);
    return () => { live = false; clearTimeout(t); };
  }, [draft?.id, draft?.kind, draft?.startDate, draft?.endDate, draft?.repeatYears, draft?.repeating, draft?.ranges, localProblem]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    if (!draft || !body || localProblem) { setProblem(localProblem); return; }
    setSaving(true); setProblem(null);
    try {
      if (draft.id) {
        const r = await storeHoursApi.update(storeId, draft.id, body);
        success('Saved', describeRosterEffect(r.data?.roster) ?? undefined);
        closeDialog();
      } else {
        const r = await storeHoursApi.create(storeId, { ...body, repeatYears: draft.repeatYears });
        const made = r.data?.created.length ?? 1;
        const left = r.data?.skipped ?? [];
        success(made > 1 ? `${made} entries added` : 'Added', describeRosterEffect(r.data?.roster) ?? undefined);
        if (left.length) { setSkipped(left.map((s) => `${formatDateRange(s.startDate, s.endDate)}: ${s.reason}`)); setDraft(null); setProblem(null); setPreview(null); }
        else closeDialog();
      }
      await load();
    } catch (e) { setProblem(getErrorMessage(e)); }
    finally { setSaving(false); }
  };

  const remove = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      const r = await storeHoursApi.remove(storeId, toDelete.id);
      success('Removed', describeRosterEffect(r.data?.roster) ?? undefined);
      setToDelete(null); await load();
    } catch (e) { showError('That did not work', getErrorMessage(e)); }
    finally { setDeleting(false); }
  };

  const setRange = (i: number, k: 'open' | 'close', v: string) => setDraft((d) => (d ? { ...d, ranges: d.ranges.map((r, j) => (j === i ? { ...r, [k]: v } : r)) } : d));
  const shiftNote = preview ? describeRosterEffect(preview, true) : null;

  return (
    <Card>
      <CardHeader
        title="Holidays and special hours"
        description="Days the store is closed, or opens on different hours. Closed days stop repeating shifts from being planned."
        action={!readOnly ? <Button size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setDraft(blank(today))}>Add</Button> : undefined}
      />
      <CardContent>
        <div className="mb-3 inline-flex rounded-xl border border-neutral-200 p-0.5 text-sm dark:border-neutral-700" role="tablist" aria-label="Which entries to show">
          {(['upcoming', 'past'] as const).map((s) => (
            <button key={s} type="button" role="tab" aria-selected={scope === s} onClick={() => setScope(s)}
              className={`rounded-lg px-3 py-1 font-medium capitalize ${scope === s ? 'bg-primary-600 text-white' : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800'}`}>{s}</button>
          ))}
        </div>

        {skipped.length > 0 && (
          <div role="status" className="mb-3 rounded-xl border border-warning-300 bg-warning-50 p-3 text-sm text-warning-800 dark:border-warning-700/50 dark:bg-warning-900/20 dark:text-warning-200">
            <p className="font-medium">Some years were not added</p>
            <ul className="mt-1 list-disc pl-5">{skipped.map((s) => <li key={s}>{s}</li>)}</ul>
            <button type="button" className="mt-2 text-xs underline" onClick={() => setSkipped([])}>Dismiss</button>
          </div>
        )}

        {loadError ? (
          <p role="alert" className="text-sm text-error-500">{loadError}</p>
        ) : !data ? (
          <p className="text-sm text-neutral-500">Loading…</p>
        ) : data.exceptions.length === 0 ? (
          <p className="rounded-xl border border-dashed border-neutral-300 px-4 py-6 text-center text-sm text-neutral-500 dark:border-neutral-700">
            {scope === 'upcoming' ? 'No holidays or special hours coming up.' : 'Nothing in the past yet.'}
          </p>
        ) : (
          <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {data.exceptions.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-3 py-2.5">
                <span className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full ${e.kind === 'closed' ? 'bg-error-50 text-error-600 dark:bg-error-900/20' : 'bg-info-50 text-info-600 dark:bg-info-900/20'}`}>
                  {e.kind === 'closed' ? <CalendarOff className="h-4 w-4" aria-hidden /> : <Clock className="h-4 w-4" aria-hidden />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-neutral-900 dark:text-white">{e.name || (e.kind === 'closed' ? 'Closed' : 'Special hours')}</p>
                  <p className="text-xs text-neutral-500">
                    {formatDateRange(e.startDate, e.endDate)}{e.days > 1 ? ` · ${e.days} days` : ''} ·{' '}
                    {e.kind === 'closed' ? 'Closed all day' : `Open ${e.ranges.map((r) => `${r.open}–${r.close}`).join(', ')}, closed the rest of the day`}
                  </p>
                  {e.note && <p className="mt-0.5 truncate text-xs text-neutral-400">{e.note}</p>}
                </div>
                {e.locked && <Badge variant="default" size="sm">Past</Badge>}
                {!readOnly && !e.locked && (
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" aria-label={`Edit ${e.name || formatDateRange(e.startDate, e.endDate)}`} onClick={() => { setDraft(fromEntry(e)); setProblem(null); }}><Pencil className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="sm" aria-label={`Remove ${e.name || formatDateRange(e.startDate, e.endDate)}`} onClick={() => setToDelete(e)}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {data && data.total > data.exceptions.length && <p className="mt-2 text-xs text-neutral-500">Showing {data.exceptions.length} of {data.total}.</p>}
      </CardContent>

      <Modal isOpen={!!draft} onClose={() => (saving ? undefined : closeDialog())} title={draft?.id ? 'Change entry' : 'Add holiday or special hours'} size="md"
        footer={<div className="flex justify-end gap-3"><Button variant="ghost" onClick={closeDialog} disabled={saving}>Cancel</Button><Button onClick={save} isLoading={saving} disabled={!!localProblem}>Save</Button></div>}>
        {draft && (
          <div className="space-y-4">
            <div className="inline-flex rounded-xl border border-neutral-200 p-0.5 text-sm dark:border-neutral-700" role="radiogroup" aria-label="What happens on these days">
              {([['closed', 'Closed all day'], ['special', 'Open special hours']] as const).map(([k, label]) => (
                <button key={k} type="button" role="radio" aria-checked={draft.kind === k} onClick={() => setDraft({ ...draft, kind: k })}
                  className={`rounded-lg px-3 py-1.5 font-medium ${draft.kind === k ? 'bg-primary-600 text-white' : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800'}`}>{label}</button>
              ))}
            </div>
            <Input label="Name" value={draft.name} maxLength={100} placeholder="e.g. Christmas Day" onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input type="date" label="First day" value={draft.startDate} onChange={(e) => setDraft({ ...draft, startDate: e.target.value, endDate: draft.endDate < e.target.value ? e.target.value : draft.endDate })} />
              <Input type="date" label="Last day" value={draft.endDate} min={draft.startDate} onChange={(e) => setDraft({ ...draft, endDate: e.target.value })} />
            </div>
            {draft.kind === 'special' && (
              <fieldset className="space-y-2">
                <legend className="mb-1 text-sm font-medium text-neutral-700 dark:text-neutral-300">Open only between</legend>
                {draft.ranges.map((r, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input type="time" aria-label={`Period ${i + 1} opens`} value={toInput(r.open)} onChange={(e) => setRange(i, 'open', e.target.value)} className={TIME} />
                    <span className="flex-shrink-0 text-neutral-400">to</span>
                    <input type="time" aria-label={`Period ${i + 1} closes`} value={toInput(r.close)} onChange={(e) => setRange(i, 'close', e.target.value)} className={TIME} />
                    {draft.ranges.length > 1 && <Button variant="ghost" size="sm" aria-label={`Remove period ${i + 1}`} onClick={() => setDraft({ ...draft, ranges: draft.ranges.filter((_, j) => j !== i) })}><X className="h-4 w-4" /></Button>}
                  </div>
                ))}
                {draft.ranges.length < MAX_RANGES && <Button variant="outline" size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setDraft({ ...draft, ranges: [...draft.ranges, { open: '16:00', close: '20:00' }] })}>Add another period</Button>}
                <p className="text-xs text-neutral-500">The store is open only during these periods on these days, and closed for the rest of the day. Each period opens and closes on the same day.</p>
              </fieldset>
            )}
            <Input label="Note (optional)" value={draft.note} maxLength={500} placeholder="Shown to staff" onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
            {!draft.id && (
              <label className="flex items-center gap-3 text-sm text-neutral-700 dark:text-neutral-300">
                <span>Repeat every year for</span>
                <select aria-label="Repeat for years" value={draft.repeatYears} onChange={(e) => setDraft({ ...draft, repeatYears: Number(e.target.value) })}
                  className="rounded-xl border border-neutral-200 bg-white px-2 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-800">
                  {[0, 1, 2].map((n) => <option key={n} value={n}>{n === 0 ? 'no more years' : `${n} more year${n > 1 ? 's' : ''}`}</option>)}
                </select>
              </label>
            )}
            {draft.kind === 'closed' && (
              <div className="rounded-xl bg-neutral-50 p-3 text-sm dark:bg-neutral-800/60" aria-live="polite">
                <p className="font-medium text-neutral-900 dark:text-white">Planned shifts</p>
                <p className="mt-0.5 text-neutral-600 dark:text-neutral-400">
                  {localProblem ? 'Fix the form to see what happens to planned shifts.' : previewing ? 'Checking…' : shiftNote ?? 'No planned shifts are affected.'}
                </p>
                {!localProblem && preview && preview.removed > 0 && (
                  <label className="mt-2 flex items-start gap-2 text-neutral-700 dark:text-neutral-300">
                    <input type="checkbox" className="mt-0.5 h-4 w-4 rounded accent-primary-600" checked={draft.repeating === 'keep'} onChange={(e) => setDraft({ ...draft, repeating: e.target.checked ? 'keep' : 'remove' })} />
                    <span>Keep these shifts (the store will staff the day anyway)</span>
                  </label>
                )}
              </div>
            )}
            {(localProblem && (draft.kind === 'special' || draft.endDate < draft.startDate)) && <p role="alert" className="text-sm text-error-500">{localProblem}</p>}
            {problem && <p role="alert" className="text-sm text-error-500">{problem}</p>}
          </div>
        )}
      </Modal>

      <ConfirmDialog isOpen={!!toDelete} title="Remove this entry?" destructive confirmLabel="Remove" isLoading={deleting} onClose={() => setToDelete(null)} onConfirm={remove}
        description={toDelete ? `${toDelete.name || (toDelete.kind === 'closed' ? 'Closed' : 'Special hours')}, ${formatDateRange(toDelete.startDate, toDelete.endDate)}. ${toDelete.kind === 'closed' ? 'Repeating shifts for those days are planned again.' : ''}` : undefined} />
    </Card>
  );
}

