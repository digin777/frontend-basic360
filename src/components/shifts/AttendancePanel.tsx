'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Lock, Pencil } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { TableSkeleton } from '@/components/ui/Loading';
import { useToast } from '@/components/ui/Toast';
import { useStore } from '@/context/StoreContext';
import { getErrorMessage } from '@/lib/api/index';
import { shiftScheduleApi, type AttendancePerson, type AttendanceReport, type AttendanceRow, type AttendanceStatus } from '@/lib/api/shiftSchedule';
import { addDays, clockTime, dayLabel, mondayOf, todayIn } from '@/lib/shiftTime';
import { useCanManage } from '@/hooks/useCanManage';
import { CorrectDialog, CorrectionHistory, LockDialog, PeriodsCard } from './AttendanceClose';
import { AttendanceRegisterGrid } from './AttendanceRegister';

const TH = 'px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500';
const TD = 'px-4 py-3 text-sm tabular-nums whitespace-nowrap';

type Preset = 'thisWeek' | 'lastWeek' | 'last7' | 'last30' | 'thisMonth' | 'custom';
const PRESETS: Array<{ id: Preset; label: string }> = [
  { id: 'thisWeek', label: 'This week' }, { id: 'lastWeek', label: 'Last week' }, { id: 'last7', label: 'Last 7 days' },
  { id: 'last30', label: 'Last 30 days' }, { id: 'thisMonth', label: 'This month' }, { id: 'custom', label: 'Custom dates' },
];

function rangeFor(preset: Preset, today: string): { from: string; to: string } {
  switch (preset) {
    case 'thisWeek': return { from: mondayOf(today), to: addDays(mondayOf(today), 6) };
    case 'lastWeek': return { from: addDays(mondayOf(today), -7), to: addDays(mondayOf(today), -1) };
    case 'last7': return { from: addDays(today, -6), to: today };
    case 'last30': return { from: addDays(today, -29), to: today };
    case 'thisMonth': return { from: `${today.slice(0, 8)}01`, to: today };
    default: return { from: addDays(today, -6), to: today };
  }
}

/** 450 -> "7h 30m", 10 -> "10m". */
export const hm = (minutes: number): string => (minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`);

const STATUS: Record<AttendanceStatus, { label: string; variant: 'success' | 'warning' | 'error' | 'info' | 'default' }> = {
  on_time: { label: 'On time', variant: 'success' },
  late: { label: 'Late', variant: 'warning' },
  missed: { label: 'Missed', variant: 'error' },
  upcoming: { label: 'Upcoming', variant: 'default' },
  not_arrived: { label: 'Not in yet', variant: 'warning' },
  in_progress: { label: 'Working now', variant: 'info' },
  unscheduled: { label: 'Not planned', variant: 'info' },
};

/** Spreadsheets run a cell that starts with = + - or @ as a formula, so a hostile name could do harm. Prefix those with a quote. */
const csvCell = (v: string | number): string => {
  const s = String(v);
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

function exportCsv(report: AttendanceReport, rows: AttendancePerson[]) {
  const head = ['Person', 'Planned shifts', 'Worked shifts', 'Missed', 'Attendance %', 'Late shifts', 'Late minutes', 'Early leaves', 'Overtime minutes', 'Hours worked', 'Not planned shifts', 'Forgot to clock out'];
  const lines = [head, ...rows.map((p) => [
    p.name, p.plannedShifts, p.workedShifts, p.missedShifts, p.attendancePercent ?? '', p.lateShifts, p.lateMinutes, p.earlyLeaveShifts, p.overtimeMinutes,
    (p.workedMinutes / 60).toFixed(2), p.unscheduledShifts, p.noClockOut,
  ])];
  const blob = new Blob([`﻿${lines.map((l) => l.map(csvCell).join(',')).join('\n')}\n`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `attendance-${report.from}-to-${report.to}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Who turned up, who was late, who worked how long. Reads what was planned against what was actually clocked. */
export function AttendancePanel({ storeId, refreshKey }: { storeId: string; refreshKey: number }) {
  const { error: showError } = useToast();
  const { store } = useStore();
  const tz = store?.timezone ?? 'UTC';
  const today = useMemo(() => todayIn(tz), [tz]);
  const [preset, setPreset] = useState<Preset>('last7');
  const [custom, setCustom] = useState(() => rangeFor('last7', todayIn(tz)));
  const [grace, setGrace] = useState(5);
  const [report, setReport] = useState<AttendanceReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<AttendancePerson | null>(null);
  const [locking, setLocking] = useState(false);
  const [view, setView] = useState<'summary' | 'register'>('summary');
  const [bump, setBump] = useState(0); // a correction or lock happened: everything re-reads
  const canClose = useCanManage('shifts.close');

  const range = preset === 'custom' ? custom : rangeFor(preset, today);
  const days = Math.round((Date.parse(`${range.to}T00:00:00Z`) - Date.parse(`${range.from}T00:00:00Z`)) / 86_400_000) + 1;
  const rangeProblem = !range.from || !range.to ? 'Choose the dates.' : range.to < range.from ? 'The last day is before the first day.' : days > 93 ? 'Choose at most 93 days.' : view === 'register' && days > 31 ? 'The register shows at most 31 days. Choose a shorter period, or switch to Summary.' : null;

  const load = useCallback(async () => {
    if (rangeProblem) { setLoading(false); return; }
    setLoading(true);
    try {
      const res = await shiftScheduleApi.attendance(storeId, { from: range.from, to: range.to, graceMinutes: grace, register: view === 'register' });
      setReport(res.data ?? null);
    } catch (err) {
      showError('Could not load the report', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [storeId, range.from, range.to, grace, rangeProblem, view, showError]);
  useEffect(() => { void load(); }, [load, refreshKey, bump]);

  const t = report?.totals;
  const cards = t ? [
    { label: 'Attendance', value: t.attendancePercent === null ? '—' : `${t.attendancePercent}%`, hint: 'of planned shifts that are over' },
    { label: 'Hours worked', value: hm(t.workedMinutes), hint: `${t.workedShifts} shift${t.workedShifts === 1 ? '' : 's'}` },
    { label: 'Missed', value: String(t.missedShifts), hint: 'planned, nobody came' },
    { label: 'Late', value: String(t.lateShifts), hint: t.lateMinutes ? `${hm(t.lateMinutes)} in total` : 'arrivals' },
    { label: 'Overtime', value: hm(t.overtimeMinutes), hint: 'past the planned end' },
  ] : [];

  return (
    <div>
      <div className="flex flex-col lg:flex-row lg:items-start gap-3 px-6 py-4 border-b border-neutral-200 dark:border-neutral-700">
        <div role="group" aria-label="View" className="inline-flex shrink-0 rounded-xl border border-neutral-200 p-0.5 dark:border-neutral-700 lg:mt-6">
          {(['summary', 'register'] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${view === v ? 'bg-primary-50 text-primary-700 dark:bg-primary-500/15 dark:text-primary-200' : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-300'}`}>
              {v === 'summary' ? 'Summary' : 'Register'}
            </button>
          ))}
        </div>
        <div className="w-full lg:w-48">
          <Select label="Period" value={preset} onChange={(e) => setPreset(e.target.value as Preset)}>
            {PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </Select>
        </div>
        {preset === 'custom' && (
          <div className="grid grid-cols-2 gap-3 lg:w-80">
            <Input label="From" type="date" value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} />
            <Input label="To" type="date" value={custom.to} min={custom.from} onChange={(e) => setCustom({ ...custom, to: e.target.value })} />
          </div>
        )}
        <div className="w-full lg:w-44">
          <Input label="Grace (minutes)" type="number" min={0} max={120} value={grace}
            onChange={(e) => setGrace(Math.min(120, Math.max(0, Math.round(Number(e.target.value) || 0))))} helperText="Not counted as late or early." />
        </div>
        <div className="lg:ml-auto lg:mt-6 flex gap-2 shrink-0">
          {canClose && (
            <Button variant="outline" size="sm" className="whitespace-nowrap" leftIcon={<Lock className="h-4 w-4" />} disabled={!!rangeProblem || range.to >= today || !report || report.frozen}
              title={range.to >= today ? 'Only finished days can be locked. Choose a period that ends before today.' : report?.frozen ? 'This period is already locked.' : undefined}
              onClick={() => setLocking(true)}>Lock period</Button>
          )}
          <Button variant="outline" size="sm" className="whitespace-nowrap" disabled={!report || report.people.length === 0} onClick={() => report && exportCsv(report, report.people)}>
            <Download className="h-4 w-4 mr-1" />Export CSV
          </Button>
        </div>
      </div>

      {report && (report.frozen || report.locks.length > 0) && (
        <div className="flex items-start gap-2 border-b border-neutral-200 dark:border-neutral-700 bg-primary-50/60 dark:bg-primary-900/10 px-6 py-3 text-sm text-neutral-700 dark:text-neutral-200">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" />
          <p>
            {report.frozen
              ? `Locked${report.locks[0]?.lockedByName ? ` by ${report.locks[0].lockedByName}` : ''} on ${new Date(report.locks[0].lockedAt).toLocaleDateString()}. These are the final figures.`
              : `Includes locked days (${report.locks.map((l) => `${dayLabel(l.from)} – ${dayLabel(l.to)}`).join(', ')}). Shifts there cannot be corrected until the period is reopened.`}
          </p>
        </div>
      )}

      {rangeProblem ? (
        <p className="p-8 text-center text-sm text-error-600">{rangeProblem}</p>
      ) : loading && !report ? (
        <div className="p-6"><TableSkeleton rows={4} columns={6} /></div>
      ) : !report || report.people.length === 0 ? (
        <div className="p-12 text-center text-sm text-neutral-500">
          Nothing was planned or worked between {dayLabel(range.from)} and {dayLabel(range.to)}.
        </div>
      ) : (
        <div className={loading ? 'opacity-60 transition-opacity' : undefined}>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 p-6">
            {cards.map((c) => (
              <div key={c.label} className="rounded-xl border border-neutral-200 dark:border-neutral-700 px-4 py-3">
                <p className="text-xs font-medium uppercase tracking-wider text-neutral-500">{c.label}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-neutral-900 dark:text-white">{c.value}</p>
                <p className="text-xs text-neutral-500">{c.hint}</p>
              </div>
            ))}
          </div>
          {view === 'register' ? (
            report.register
              ? <AttendanceRegisterGrid register={report.register} onPerson={(id) => { const p = report.people.find((x) => x.userId === id); if (p) setDetail(p); }} />
              : <p className="p-8 text-center text-sm text-neutral-500">Loading the register…</p>
          ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-y border-neutral-200 dark:border-neutral-700">
                  <th className={TH}>Person</th>
                  <th className={`${TH} text-right`}>Planned</th>
                  <th className={`${TH} text-right`}>Worked</th>
                  <th className={`${TH} text-right`}>Missed</th>
                  <th className={`${TH} text-right`}>Late</th>
                  <th className={`${TH} text-right hidden md:table-cell`}>Overtime</th>
                  <th className={`${TH} text-right`}>Hours</th>
                  <th className={`${TH} text-right hidden sm:table-cell`}>Attendance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 dark:divide-neutral-700">
                {report.people.map((p) => (
                  <tr key={p.userId} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/50 cursor-pointer" onClick={() => setDetail(p)}>
                    <td className="px-4 py-3 text-sm font-medium">
                      <button type="button" className="text-left text-neutral-900 dark:text-white hover:text-primary-600" onClick={() => setDetail(p)}>{p.name}</button>
                      {p.noClockOut > 0 && <span className="ml-2 text-xs text-warning-600">forgot to clock out ×{p.noClockOut}</span>}
                    </td>
                    <td className={`${TD} text-right`}>{p.plannedShifts}</td>
                    <td className={`${TD} text-right`}>{p.workedShifts}</td>
                    <td className={`${TD} text-right ${p.missedShifts ? 'font-medium text-error-600' : 'text-neutral-500'}`}>{p.missedShifts}</td>
                    <td className={`${TD} text-right ${p.lateShifts ? 'text-warning-600' : 'text-neutral-500'}`}>{p.lateShifts ? `${p.lateShifts} (${hm(p.lateMinutes)})` : 0}</td>
                    <td className={`${TD} text-right hidden md:table-cell text-neutral-600 dark:text-neutral-300`}>{p.overtimeMinutes ? hm(p.overtimeMinutes) : '—'}</td>
                    <td className={`${TD} text-right font-medium`}>{hm(p.workedMinutes)}</td>
                    <td className={`${TD} text-right hidden sm:table-cell`}>{p.attendancePercent === null ? '—' : `${p.attendancePercent}%`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}
          <p className="px-6 py-4 text-xs text-neutral-500">
            {dayLabel(report.from)} – {dayLabel(report.to)} in this store&apos;s time zone ({report.timezone}). Missed means a planned shift that is over with no clock-in.
            Hours are clock-in to clock-out minus breaks. Click a person for the day-by-day list.
          </p>
        </div>
      )}

      <PeriodsCard storeId={storeId} canClose={canClose} refreshKey={refreshKey + bump}
        onView={(p) => { setCustom({ from: p.from, to: p.to }); setPreset('custom'); setGrace(p.graceMinutes); }} onChanged={() => setBump((n) => n + 1)} />

      {detail && report && <DetailDialog storeId={storeId} person={detail} from={report.from} to={report.to} grace={grace} tz={tz} bump={bump} onChanged={() => setBump((n) => n + 1)} onClose={() => setDetail(null)} />}
      {locking && <LockDialog storeId={storeId} from={range.from} to={range.to} grace={grace} onClose={() => setLocking(false)} onSaved={() => { setLocking(false); setBump((n) => n + 1); }} />}
    </div>
  );
}

function DetailDialog({ storeId, person, from, to, grace, tz, bump, onChanged, onClose }: {
  storeId: string; person: AttendancePerson; from: string; to: string; grace: number; tz: string; bump: number; onChanged: () => void; onClose: () => void;
}) {
  const { error: showError } = useToast();
  const [rows, setRows] = useState<AttendanceRow[] | null>(null);
  const [truncated, setTruncated] = useState(false);
  const [fixing, setFixing] = useState<AttendanceRow | null>(null);
  const [reload, setReload] = useState(0);
  const canCorrect = useCanManage('shifts.correct');

  useEffect(() => {
    let live = true;
    shiftScheduleApi.attendance(storeId, { from, to, userId: person.userId, graceMinutes: grace })
      .then((res) => { if (live) { setRows(res.data?.rows ?? []); setTruncated(!!res.data?.truncated); } })
      .catch((err) => { if (live) { setRows([]); showError('Could not load the details', getErrorMessage(err)); } });
    return () => { live = false; };
  }, [storeId, person.userId, from, to, grace, showError, bump, reload]);

  return (
    <Modal isOpen onClose={onClose} title={person.name} description={`${dayLabel(from)} – ${dayLabel(to)}`} size="xl"
      footer={<div className="flex justify-end"><Button variant="outline" onClick={onClose}>Close</Button></div>}>
      {rows === null ? (
        <TableSkeleton rows={4} columns={5} />
      ) : rows.length === 0 ? (
        <p className="text-sm text-neutral-500">Nothing in this period.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-700">
                <th className={TH}>Day</th>
                <th className={TH}>Planned</th>
                <th className={TH}>Clocked</th>
                <th className={`${TH} text-right`}>Hours</th>
                <th className={TH}>Result</th>
                {canCorrect && <th className={TH}><span className="sr-only">Fix</span></th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {rows.map((r, i) => (
                <tr key={`${r.date}-${i}`}>
                  <td className="px-4 py-2 text-sm whitespace-nowrap">{dayLabel(r.date)}</td>
                  <td className="px-4 py-2 text-sm tabular-nums whitespace-nowrap">{r.shift ? `${r.shift.name} ${clockTime(r.shift.startsAt, tz)}–${clockTime(r.shift.endsAt, tz)}` : <span className="text-neutral-400">Not planned</span>}</td>
                  <td className="px-4 py-2 text-sm tabular-nums whitespace-nowrap">
                    {r.clockIn ? `${clockTime(r.clockIn, tz)}–${r.clockOut ? clockTime(r.clockOut, tz) : '…'}` : '—'}
                  </td>
                  <td className="px-4 py-2 text-sm tabular-nums text-right">{r.workedMinutes ? hm(r.workedMinutes) : '—'}</td>
                  <td className="px-4 py-2 text-sm">
                    <Badge variant={STATUS[r.status].variant} size="sm">{STATUS[r.status].label}</Badge>
                    <span className="ml-2 text-xs text-neutral-500">
                      {[
                        r.lateMinutes ? `${r.lateMinutes} min late` : '',
                        r.earlyLeaveMinutes ? `left ${r.earlyLeaveMinutes} min early` : '',
                        r.overtimeMinutes ? `${hm(r.overtimeMinutes)} overtime` : '',
                        r.flags.includes('no_clock_out') ? 'no clock-out' : '',
                      ].filter(Boolean).join(' · ')}
                    </span>
                  </td>
                  {canCorrect && (
                    <td className="px-4 py-2 text-sm text-right whitespace-nowrap">
                      {r.workedIds.length === 1 && !r.locked && (
                        <Button size="xs" variant="outline" leftIcon={<Pencil className="h-3.5 w-3.5" />} onClick={() => setFixing(r)}>Fix</Button>
                      )}
                      {r.locked && r.workedIds.length > 0 && <span className="inline-flex items-center gap-1 text-xs text-neutral-400"><Lock className="h-3 w-3" />Locked</span>}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {truncated && <p className="mt-3 text-xs text-neutral-500">Showing the first rows only. Choose a shorter period to see the rest.</p>}
        </div>
      )}
      <CorrectionHistory storeId={storeId} userId={person.userId} from={from} to={to} tz={tz} refreshKey={bump + reload} />
      {fixing && <CorrectDialog storeId={storeId} row={fixing} tz={tz} onClose={() => setFixing(null)} onSaved={() => { setFixing(null); setReload((n) => n + 1); onChanged(); }} />}
    </Modal>
  );
}
