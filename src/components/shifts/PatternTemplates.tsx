'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Layers, Pencil, Plus, RefreshCw, Trash2, Users } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { getErrorMessage } from '@/lib/api/index';
import {
  shiftScheduleApi, type CreatePatternResult, type PatternTemplate, type RosterPerson, type ShiftType, type TemplateSyncResult,
} from '@/lib/api/shiftSchedule';
import type { ApiError } from '@/types';
import { SlotGrid, cellsOf, slotInputs, type Cells } from './PatternGrid';

const dateLabel = (ymd: string) => new Date(`${ymd}T00:00:00Z`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/**
 * Named weekly patterns ("Opening crew"). A template does not schedule anyone by itself: applying it gives people their own
 * weekly pattern, and changing it only updates them when you press "Update people" (after a preview).
 */
export function TemplatesCard({
  storeId, canManage, staff, types, today, refreshKey, onChanged,
}: { storeId: string; canManage: boolean; staff: RosterPerson[]; types: ShiftType[]; today: string; refreshKey: number; onChanged: () => void }) {
  const { success, error: showError } = useToast();
  const [templates, setTemplates] = useState<PatternTemplate[]>([]);
  const [editing, setEditing] = useState<PatternTemplate | 'new' | null>(null);
  const [applying, setApplying] = useState<PatternTemplate | null>(null);
  const [syncing, setSyncing] = useState<PatternTemplate | null>(null);
  const [deleting, setDeleting] = useState<PatternTemplate | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setTemplates((await shiftScheduleApi.templates(storeId)).data?.templates ?? []); } catch { setTemplates([]); }
  }, [storeId]);
  useEffect(() => { void load(); }, [load, refreshKey]);
  const changed = () => { void load(); onChanged(); };

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      const res = await shiftScheduleApi.deleteTemplate(storeId, deleting.id);
      success('Template deleted', res.data?.detached ? `${res.data.detached} pattern${res.data.detached === 1 ? '' : 's'} kept as ${res.data.detached === 1 ? 'the person\'s' : 'their'} own.` : undefined);
      setDeleting(null);
      changed();
    } catch (err) {
      showError('Could not delete the template', getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (!canManage && templates.length === 0) return null;

  return (
    <div className="border-b border-neutral-200 dark:border-neutral-700 px-6 py-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">Templates</h3>
          <p className="text-xs text-neutral-500">Save a week once, then give it to as many people as you like.</p>
        </div>
        {canManage && <Button variant="outline" size="sm" onClick={() => setEditing('new')} leftIcon={<Plus className="h-4 w-4" />}>New template</Button>}
      </div>
      {templates.length === 0 ? (
        <p className="mt-3 text-sm text-neutral-500">No templates yet. A template is handy when several people work the same week.</p>
      ) : (
        <ul className="mt-3 divide-y divide-neutral-100 dark:divide-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-700">
          {templates.map((t) => (
            <li key={t.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-neutral-900 dark:text-white">
                  <Layers className="h-4 w-4 text-neutral-400" aria-hidden />{t.name}
                  {t.cycleWeeks > 1 && <span className="text-xs font-normal text-neutral-500">({t.cycleWeeks}-week rotation)</span>}
                  <span className="inline-flex items-center gap-1 text-xs font-normal text-neutral-500"><Users className="h-3.5 w-3.5" aria-hidden />{t.people} {t.people === 1 ? 'person' : 'people'}</span>
                  {t.outOfDate > 0 && <Badge variant="warning" size="sm">{t.outOfDate} to update</Badge>}
                </p>
                <p className="truncate text-xs text-neutral-500" title={t.summary}>{t.summary}</p>
              </div>
              {canManage && (
                <div className="flex flex-wrap gap-2">
                  {t.outOfDate > 0 && <Button size="xs" onClick={() => setSyncing(t)} leftIcon={<RefreshCw className="h-3.5 w-3.5" />}>Update people</Button>}
                  <Button size="xs" variant="outline" onClick={() => setApplying(t)}>Give to people</Button>
                  <Button size="xs" variant="outline" onClick={() => setEditing(t)} aria-label={`Edit ${t.name}`} title="Edit this template"><Pencil className="h-3.5 w-3.5" /></Button>
                  <Button size="xs" variant="outline" onClick={() => setDeleting(t)} aria-label={`Delete ${t.name}`} title="Delete this template"><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {editing && <TemplateDialog storeId={storeId} template={editing === 'new' ? null : editing} types={types} onClose={() => setEditing(null)} onDone={() => { setEditing(null); changed(); }} />}
      {applying && <ApplyTemplateDialog storeId={storeId} template={applying} staff={staff} today={today} onClose={() => setApplying(null)} onDone={() => { setApplying(null); changed(); }} />}
      {syncing && <SyncTemplateDialog storeId={storeId} template={syncing} today={today} onClose={() => setSyncing(null)} onDone={() => { setSyncing(null); changed(); }} />}
      <ConfirmDialog
        isOpen={!!deleting}
        title="Delete this template?"
        description={deleting ? `"${deleting.name}" is removed. The ${deleting.people} pattern${deleting.people === 1 ? '' : 's'} made from it and all their shifts stay exactly as they are; they just stop following it.` : undefined}
        confirmLabel="Delete template"
        destructive
        isLoading={busy}
        onConfirm={remove}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}

function TemplateDialog({ storeId, template, types, onClose, onDone }: { storeId: string; template: PatternTemplate | null; types: ShiftType[]; onClose: () => void; onDone: () => void }) {
  const { success, error: showError } = useToast();
  const [name, setName] = useState(template?.name ?? '');
  const [cycle, setCycle] = useState(template?.cycleWeeks ?? 1);
  const [cells, setCells] = useState<Cells>(() => cellsOf(template, types));
  const [busy, setBusy] = useState(false);

  const problem = (): string | null => {
    if (!name.trim()) return 'Give the template a name.';
    const s = slotInputs(cells, cycle);
    if (!s.length) return 'Add at least one shift.';
    if (s.some((x) => !x.shiftTypeId && x.startTime === x.endTime)) return 'A shift cannot start and end at the same time.';
    return null;
  };

  const save = async () => {
    const p = problem();
    if (p) return showError('Check the form', p);
    setBusy(true);
    try {
      const body = { name: name.trim(), cycleWeeks: cycle, slots: slotInputs(cells, cycle) };
      if (template) {
        const res = await shiftScheduleApi.updateTemplate(storeId, template.id, body);
        const left = res.data?.template.outOfDate ?? 0;
        success('Template saved', left ? `${left} ${left === 1 ? 'person has' : 'people have'} not got the new shifts yet. Use "Update people".` : undefined);
      } else {
        await shiftScheduleApi.createTemplate(storeId, body);
        success('Template saved');
      }
      onDone();
    } catch (err) {
      showError('Could not save the template', getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={template ? `Edit "${template.name}"` : 'New template'}
      description={template && template.people > 0
        ? `Saving does not change anyone's schedule yet. ${template.people} ${template.people === 1 ? 'person follows' : 'people follow'} it; use "Update people" afterwards.`
        : 'Plan the week once. Then give it to people from the list.'}
      size="xl"
      footer={<div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3"><Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button><Button onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save template'}</Button></div>}
    >
      <div className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input label="Name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Opening crew" />
          <Select label="Repeats every" value={String(cycle)} onChange={(e) => setCycle(Number(e.target.value))}>
            <option value="1">Week (the same every week)</option>
            <option value="2">2 weeks (week A / week B)</option>
            <option value="3">3 weeks</option>
            <option value="4">4 weeks</option>
          </Select>
        </div>
        <SlotGrid cycle={cycle} cells={cells} types={types} onChange={setCells} />
      </div>
    </Modal>
  );
}

function ApplyTemplateDialog({ storeId, template, staff, today, onClose, onDone }: { storeId: string; template: PatternTemplate; staff: RosterPerson[]; today: string; onClose: () => void; onDone: () => void }) {
  const { success, error: showError } = useToast();
  const [weeks, setWeeks] = useState<Record<string, number>>({}); // selected person -> week of the rotation they start on
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState('');
  const [preview, setPreview] = useState<CreatePatternResult | null>(null);
  const [clashes, setClashes] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const ids = Object.keys(weeks);
  const dirty = () => { setPreview(null); setClashes([]); };

  const toggle = (id: string) => {
    const next = { ...weeks };
    if (id in next) delete next[id]; else next[id] = 0;
    setWeeks(next);
    dirty();
  };

  const run = async (dryRun: boolean) => {
    if (!ids.length) return showError('Check the form', 'Choose at least one person.');
    if (endDate && endDate < startDate) return showError('Check the form', 'The end date is before the start date.');
    setBusy(true);
    setClashes([]);
    try {
      const res = await shiftScheduleApi.applyTemplate(storeId, template.id, {
        people: ids.map((userId) => ({ userId, startWeek: weeks[userId] })), startDate, endDate: endDate || null, dryRun,
      });
      if (dryRun) { setPreview(res.data ?? null); return; }
      success('Weekly pattern saved', `${res.data?.created ?? 0} shifts are on the schedule now.`);
      onDone();
    } catch (err) {
      const conflicts = (err as ApiError)?.details?.conflicts as Array<{ userName: string; reason: string }> | undefined;
      if (conflicts?.length) setClashes(conflicts.map((c) => `${c.userName}: ${c.reason}`));
      showError(dryRun ? 'Preview failed' : 'Nothing was saved', getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`Give "${template.name}" to people`}
      description={template.summary}
      size="lg"
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant="outline" onClick={() => run(true)} disabled={busy}>Preview</Button>
          <Button onClick={() => run(false)} disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button>
        </div>
      }
    >
      <div className="space-y-5">
        <fieldset>
          <legend className="text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">People</legend>
          {staff.length === 0 ? (
            <p className="text-sm text-neutral-500">No one can work in this store yet.</p>
          ) : (
            <div className="max-h-52 overflow-y-auto rounded-xl border border-neutral-200 dark:border-neutral-700 divide-y divide-neutral-100 dark:divide-neutral-800">
              {staff.map((s) => (
                <div key={s.id} className="flex items-center gap-3 px-3 py-2 text-sm hover:bg-neutral-50 dark:hover:bg-neutral-800/50">
                  <label className="flex flex-1 items-center gap-3 cursor-pointer">
                    <input type="checkbox" className="h-4 w-4 rounded accent-primary-600" checked={s.id in weeks} onChange={() => toggle(s.id)} />
                    <span className="text-neutral-900 dark:text-white">{s.name}</span>
                  </label>
                  {template.cycleWeeks > 1 && s.id in weeks && (
                    <select aria-label={`${s.name} starts on`} value={weeks[s.id]} onChange={(e) => { setWeeks({ ...weeks, [s.id]: Number(e.target.value) }); dirty(); }}
                      className="rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 px-2 py-1 text-xs">
                      {Array.from({ length: template.cycleWeeks }, (_, w) => <option key={w} value={w}>Starts on week {w + 1}</option>)}
                    </select>
                  )}
                </div>
              ))}
            </div>
          )}
          {template.cycleWeeks > 1 && <p className="mt-1 text-xs text-neutral-500">In a rotation, people can start on different weeks so the teams alternate.</p>}
        </fieldset>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input label="Starts" type="date" value={startDate} min={today} onChange={(e) => { setStartDate(e.target.value); dirty(); }} />
          <Input label="Ends (optional)" type="date" value={endDate} min={startDate} onChange={(e) => { setEndDate(e.target.value); dirty(); }} helperText="Leave empty to repeat until you stop it." />
        </div>
        {clashes.length > 0 && (
          <div role="alert" className="rounded-xl px-4 py-3 text-sm bg-error-50 text-error-800 dark:bg-error-500/10 dark:text-error-200">
            <p className="font-medium">Someone would be double-booked</p>
            <ul className="mt-1 space-y-0.5">{clashes.slice(0, 10).map((c, i) => <li key={i}>{c}</li>)}</ul>
          </div>
        )}
        {preview && (
          <div role="status" className="rounded-xl px-4 py-3 text-sm bg-neutral-50 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200">
            <p className="font-medium">This is what would happen</p>
            <p className="mt-1">{preview.upcoming} shift{preview.upcoming === 1 ? '' : 's'} in the first eight weeks for {ids.length} {ids.length === 1 ? 'person' : 'people'}.</p>
            {preview.blockedCount > 0 && (
              <p className="mt-1 text-warning-700 dark:text-warning-300">
                {preview.blockedCount} day{preview.blockedCount === 1 ? '' : 's'} left out because the person already has another shift then
                {' '}({preview.blocked.slice(0, 5).map((b) => `${b.userName} ${dateLabel(b.date)}`).join(', ')}{preview.blockedCount > 5 ? ', …' : ''}).
              </p>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}

const SYNC_LABEL = { updated: { text: 'Will change', variant: 'info' }, unchanged: { text: 'Already the same', variant: 'default' }, skipped: { text: 'Cannot change', variant: 'warning' } } as const;

function SyncTemplateDialog({ storeId, template, today, onClose, onDone }: { storeId: string; template: PatternTemplate; today: string; onClose: () => void; onDone: () => void }) {
  const { success, error: showError } = useToast();
  const [from, setFrom] = useState(today);
  const [result, setResult] = useState<TemplateSyncResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // The preview is the real thing run and undone, so what is shown is exactly what will happen.
  useEffect(() => {
    let live = true;
    setLoading(true);
    shiftScheduleApi.syncTemplate(storeId, template.id, { effectiveFrom: from, dryRun: true })
      .then((res) => { if (live) setResult(res.data ?? null); })
      .catch((err) => { if (live) { setResult(null); showError('Could not preview', getErrorMessage(err)); } })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [storeId, template.id, from, showError]);

  const apply = async () => {
    setBusy(true);
    try {
      const res = await shiftScheduleApi.syncTemplate(storeId, template.id, { effectiveFrom: from });
      const d = res.data;
      success('People updated', `${d?.updated ?? 0} updated${d?.skipped ? `, ${d.skipped} could not be changed` : ''}.`);
      onDone();
    } catch (err) {
      showError('Could not update', getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const nothing = useMemo(() => !!result && result.results.length === 0, [result]);
  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`Update people on "${template.name}"`}
      description="Brings everyone who follows this template up to its latest shifts. People whose pattern you changed by hand are left alone."
      size="lg"
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button onClick={apply} disabled={busy || loading || !result || result.updated + result.unchanged === 0}>{busy ? 'Updating…' : `Update ${result?.updated ?? 0} ${result?.updated === 1 ? 'person' : 'people'}`}</Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Input label="Changes start on" type="date" value={from} min={today} onChange={(e) => e.target.value && setFrom(e.target.value)}
          helperText="Earlier weeks, worked shifts and days you adjusted by hand stay as they are." />
        {loading ? (
          <p className="text-sm text-neutral-500">Checking everyone…</p>
        ) : nothing ? (
          <p className="text-sm text-neutral-500">Everyone is already up to date.</p>
        ) : result && (
          <ul className="divide-y divide-neutral-100 dark:divide-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-700">
            {result.results.map((r) => (
              <li key={r.patternId} className="px-4 py-2 text-sm">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-neutral-900 dark:text-white">{r.userName}</span>
                  <Badge variant={SYNC_LABEL[r.status].variant} size="sm">{SYNC_LABEL[r.status].text}</Badge>
                </div>
                {r.reason && <p className="mt-0.5 text-xs text-warning-700 dark:text-warning-300">{r.reason}</p>}
                {r.rotationRestarts && <p className="mt-0.5 text-xs text-neutral-500">The rotation length changed, so it starts again at week 1 from this date.</p>}
              </li>
            ))}
          </ul>
        )}
        {result?.truncated && <p className="text-xs text-neutral-500">Only the first {result.results.length} are shown. Run it again for the rest.</p>}
        {result && result.skipped > 0 && <p className="text-xs text-neutral-500">People who cannot be changed keep their current shifts and stay on the list, so you can fix the clash and run this again.</p>}
      </div>
    </Modal>
  );
}
