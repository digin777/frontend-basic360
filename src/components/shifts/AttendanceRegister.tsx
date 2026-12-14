'use client';

import type { AttendanceRegister, AttendanceStatus } from '@/lib/api/shiftSchedule';
import { dayLabel } from '@/lib/shiftTime';
import { hm } from './AttendancePanel';

/** One letter per status so the register can be read at a glance and is still clear without colour. */
const MARK: Record<AttendanceStatus, { letter: string; label: string; cls: string }> = {
  on_time: { letter: 'P', label: 'Present', cls: 'bg-success-500/15 text-success-600 dark:text-success-500' },
  late: { letter: 'L', label: 'Late', cls: 'bg-warning-500/20 text-warning-600 dark:text-warning-500' },
  missed: { letter: 'A', label: 'Absent (missed)', cls: 'bg-error-500/15 text-error-600 dark:text-error-500' },
  in_progress: { letter: 'W', label: 'Working now', cls: 'bg-info-500/15 text-info-600 dark:text-info-500' },
  not_arrived: { letter: '?', label: 'Not in yet', cls: 'bg-warning-50 text-warning-600 dark:bg-warning-500/10 dark:text-warning-500' },
  unscheduled: { letter: 'U', label: 'Worked, not planned', cls: 'bg-neutral-100 text-neutral-700 dark:bg-neutral-700 dark:text-neutral-200' },
  upcoming: { letter: '·', label: 'Planned', cls: 'text-neutral-400' },
};
const LEGEND: AttendanceStatus[] = ['on_time', 'late', 'missed', 'in_progress', 'unscheduled', 'upcoming'];
const WEEKDAY = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const parts = (ymd: string) => ({ day: Number(ymd.slice(8, 10)), dow: new Date(`${ymd}T00:00:00Z`).getUTCDay() });

/** The attendance register: who was there on which day. Click a name for their day-by-day list. */
export function AttendanceRegisterGrid({ register, onPerson }: { register: AttendanceRegister; onPerson: (userId: string) => void }) {
  if (register.people.length === 0) {
    return <p className="p-12 text-center text-sm text-neutral-500">Nothing was planned or worked in these days.</p>;
  }
  return (
    <div>
      <div className="overflow-x-auto">
        <table className="border-separate border-spacing-0 text-sm" aria-label="Attendance register">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 min-w-[9rem] border-b border-neutral-200 bg-white px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:border-neutral-700 dark:bg-neutral-900">Person</th>
              {register.days.map((d) => {
                const { day, dow } = parts(d);
                const weekend = dow === 0 || dow === 6;
                return (
                  <th key={d} scope="col" title={dayLabel(d)} className={`min-w-[2rem] border-b border-neutral-200 px-0.5 py-1 text-center text-[11px] font-medium dark:border-neutral-700 ${weekend ? 'text-neutral-400' : 'text-neutral-600 dark:text-neutral-300'}`}>
                    <span className="block tabular-nums">{day}</span>
                    <span className="block text-[10px] opacity-70">{WEEKDAY[dow]}</span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {register.people.map((p) => (
              <tr key={p.userId} className="group">
                <th scope="row" className="sticky left-0 z-10 border-b border-neutral-100 bg-white px-4 py-1.5 text-left font-medium dark:border-neutral-800 dark:bg-neutral-900">
                  <button type="button" onClick={() => onPerson(p.userId)} className="text-left text-neutral-900 hover:text-primary-600 dark:text-white">{p.name}</button>
                </th>
                {register.days.map((d) => {
                  const c = p.cells[d];
                  const m = c ? MARK[c.status] : null;
                  const tip = c ? `${p.name}, ${dayLabel(d)}: ${m!.label}${c.workedMinutes ? `, ${hm(c.workedMinutes)} worked` : ''}${c.flags.includes('overtime') ? ', overtime' : ''}${c.flags.includes('no_clock_out') ? ', forgot to clock out' : ''}` : undefined;
                  return (
                    <td key={d} className="border-b border-neutral-100 p-0.5 text-center dark:border-neutral-800">
                      {c ? (
                        <span title={tip} aria-label={tip} className={`relative inline-flex h-7 w-7 items-center justify-center rounded-md text-xs font-semibold ${m!.cls}`}>
                          {m!.letter}
                          {(c.flags.includes('no_clock_out') || c.flags.includes('overtime')) && (
                            <span aria-hidden className="absolute -right-0.5 -top-0.5 text-[10px] leading-none">{c.flags.includes('no_clock_out') ? '!' : '+'}</span>
                          )}
                        </span>
                      ) : null}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-6 py-4 text-xs text-neutral-500">
        {LEGEND.map((s) => (
          <span key={s} className="inline-flex items-center gap-1.5">
            <span className={`inline-flex h-5 w-5 items-center justify-center rounded text-[11px] font-semibold ${MARK[s].cls}`}>{MARK[s].letter}</span>{MARK[s].label}
          </span>
        ))}
        <span><b>+</b> overtime</span><span><b>!</b> forgot to clock out</span>
      </div>
    </div>
  );
}
