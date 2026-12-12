'use client';

import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { TableSkeleton } from '@/components/ui/Loading';
import { useToast } from '@/components/ui/Toast';
import { getErrorMessage } from '@/lib/api/index';
import { shiftScheduleApi, type ShiftType } from '@/lib/api/shiftSchedule';
import { SHIFT_COLORS, crossesMidnight } from '@/lib/shiftTime';

const TH = 'px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500';

interface Form {
  name: string;
  startTime: string;
  endTime: string;
  color: string;
  isActive: boolean;
  applyToFuture: boolean;
}
const EMPTY: Form = { name: '', startTime: '09:00', endTime: '17:00', color: SHIFT_COLORS[0], isActive: true, applyToFuture: false };

/** The shifts a store offers ("Morning 09:00-17:00"). Templates: planned shifts keep their own copy of the times. */
export function ShiftTypesPanel({ storeId, canManage, onChanged }: { storeId: string; canManage: boolean; onChanged?: () => void }) {
  const { success, error: showError } = useToast();
  const [types, setTypes] = useState<ShiftType[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<ShiftType | 'new' | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<ShiftType | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await shiftScheduleApi.listTypes(storeId);
      setTypes(res.data?.shiftTypes ?? []);
    } catch (err) {
      showError('Could not load shift types', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [storeId, showError]);
  useEffect(() => { void load(); }, [load]);

  const open = (t: ShiftType | 'new') => {
    setEditing(t);
    setForm(t === 'new' ? EMPTY : { name: t.name, startTime: t.startTime, endTime: t.endTime, color: t.color ?? SHIFT_COLORS[0], isActive: t.isActive, applyToFuture: false });
  };

  const save = async () => {
    if (!form.name.trim()) return showError('Give the shift a name', 'For example "Morning".');
    if (form.startTime === form.endTime) return showError('Check the times', 'A shift cannot start and end at the same time.');
    setBusy(true);
    try {
      if (editing === 'new') {
        await shiftScheduleApi.createType(storeId, { name: form.name.trim(), startTime: form.startTime, endTime: form.endTime, color: form.color });
        success('Shift type added', form.name.trim());
      } else if (editing) {
        const res = await shiftScheduleApi.updateType(storeId, editing.id, {
          name: form.name.trim(), startTime: form.startTime, endTime: form.endTime, color: form.color, isActive: form.isActive, applyToFuture: form.applyToFuture,
        });
        const moved = res.data?.updatedAssignments ?? 0;
        success('Shift type saved', moved ? `${moved} planned shift${moved === 1 ? '' : 's'} moved too` : form.name.trim());
      }
      setEditing(null);
      await load();
      onChanged?.();
    } catch (err) {
      showError('Could not save', getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      await shiftScheduleApi.deleteType(storeId, removing.id);
      success('Shift type deleted', 'Shifts already planned keep their times.');
      setRemoving(null);
      await load();
      onChanged?.();
    } catch (err) {
      showError('Could not delete', getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <div className="p-6"><TableSkeleton rows={3} columns={4} /></div>;

  return (
    <div>
      <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-neutral-200 dark:border-neutral-700">
        <p className="text-sm text-neutral-500">Shift types are the building blocks of the schedule. Times are in this store&apos;s time zone.</p>
        {canManage && <Button size="sm" onClick={() => open('new')}><Plus className="h-4 w-4 mr-1" />Add shift type</Button>}
      </div>
      {types.length === 0 ? (
        <div className="p-12 text-center text-sm text-neutral-500">No shift types yet. Add one (for example Morning 09:00 to 17:00), then plan staff on it.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-700">
                <th className={TH}>Shift</th>
                <th className={TH}>Hours</th>
                <th className={TH}>Status</th>
                {canManage && <th className={`${TH} text-right`}>Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-700">
              {types.map((t) => (
                <tr key={t.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/50">
                  <td className="px-6 py-4 text-sm font-medium text-neutral-900 dark:text-white">
                    <span className="inline-block h-3 w-3 rounded-full mr-2 align-middle" style={{ background: t.color ?? '#94a3b8' }} />
                    {t.name}
                  </td>
                  <td className="px-6 py-4 text-sm tabular-nums text-neutral-600 dark:text-neutral-300">
                    {t.startTime} – {t.endTime}
                    {crossesMidnight(t.startTime, t.endTime) && <span className="ml-2 text-xs text-neutral-500">(ends next day)</span>}
                  </td>
                  <td className="px-6 py-4"><Badge variant={t.isActive ? 'success' : 'default'} size="sm">{t.isActive ? 'Active' : 'Switched off'}</Badge></td>
                  {canManage && (
                    <td className="px-6 py-4 text-right whitespace-nowrap">
                      <Button variant="outline" size="sm" onClick={() => open(t)} aria-label={`Edit ${t.name}`}><Pencil className="h-4 w-4" /></Button>
                      <Button variant="outline" size="sm" className="ml-2" onClick={() => setRemoving(t)} aria-label={`Delete ${t.name}`}><Trash2 className="h-4 w-4" /></Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        isOpen={!!editing}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Add shift type' : 'Edit shift type'}
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setEditing(null)} disabled={busy}>Cancel</Button>
            <Button onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Input label="Name" value={form.name} maxLength={60} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Morning" />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Starts" type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
            <Input label="Ends" type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} />
          </div>
          {crossesMidnight(form.startTime, form.endTime) && form.startTime !== form.endTime && (
            <p className="text-xs text-neutral-500">This shift ends the next day.</p>
          )}
          <div>
            <span className="block text-xs font-medium text-neutral-500 mb-1.5">Colour</span>
            <div className="flex gap-2" role="radiogroup" aria-label="Colour">
              {SHIFT_COLORS.map((c) => (
                <button key={c} type="button" role="radio" aria-checked={form.color === c} aria-label={c} onClick={() => setForm({ ...form, color: c })}
                  className={`h-7 w-7 rounded-full border-2 ${form.color === c ? 'border-neutral-900 dark:border-white' : 'border-transparent'}`} style={{ background: c }} />
              ))}
            </div>
          </div>
          {editing && editing !== 'new' && (
            <>
              <label className="flex items-center gap-2 text-sm text-neutral-700 dark:text-neutral-300">
                <input type="checkbox" className="h-4 w-4 rounded accent-primary-600" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
                Active (can be planned)
              </label>
              <label className="flex items-start gap-2 text-sm text-neutral-700 dark:text-neutral-300">
                <input type="checkbox" className="mt-0.5 h-4 w-4 rounded accent-primary-600" checked={form.applyToFuture} onChange={(e) => setForm({ ...form, applyToFuture: e.target.checked })} />
                <span>Also change shifts already planned on this type that have not started. <span className="text-neutral-500">Leave off to keep them as planned.</span></span>
              </label>
            </>
          )}
        </div>
      </Modal>

      <Modal
        isOpen={!!removing}
        onClose={() => setRemoving(null)}
        title="Delete shift type"
        description={removing ? `Delete "${removing.name}"? Shifts already planned on it keep their times.` : undefined}
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setRemoving(null)} disabled={busy}>Cancel</Button>
            <Button onClick={remove} disabled={busy}>{busy ? 'Deleting…' : 'Delete'}</Button>
          </div>
        }
      >
        <p className="text-sm text-neutral-500">You can always add it again later.</p>
      </Modal>
    </div>
  );
}
