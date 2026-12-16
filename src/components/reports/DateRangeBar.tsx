'use client';

import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { PRESETS, type Preset } from '@/lib/reportFormat';

/** Period picker shared by the reports. Dates are the store's own days. */
export function DateRangeBar({ preset, onPreset, custom, onCustom, problem, children }: {
  preset: Preset;
  onPreset: (p: Preset) => void;
  custom: { from: string; to: string };
  onCustom: (r: { from: string; to: string }) => void;
  problem: string | null;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 border-b border-neutral-200 px-6 py-4 dark:border-neutral-700 lg:flex-row lg:items-start">
      <div className="w-full lg:w-48">
        <Select label="Period" value={preset} onChange={(e) => onPreset(e.target.value as Preset)}>
          {PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </Select>
      </div>
      {preset === 'custom' && (
        <div className="grid grid-cols-2 gap-3 lg:w-80">
          <Input label="From" type="date" value={custom.from} onChange={(e) => onCustom({ ...custom, from: e.target.value })} />
          <Input label="To" type="date" value={custom.to} min={custom.from} onChange={(e) => onCustom({ ...custom, to: e.target.value })} />
        </div>
      )}
      {children && <div className="flex flex-wrap items-end gap-3 lg:ml-auto">{children}</div>}
      {problem && <p role="alert" className="text-sm text-error-600 dark:text-error-400 lg:self-end">{problem}</p>}
    </div>
  );
}
