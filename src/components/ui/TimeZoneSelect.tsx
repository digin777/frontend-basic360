'use client';

import { useMemo } from 'react';
import { Select } from './Select';
import { allZoneIds, groupZones, modernZoneId } from '@/lib/timeZones';

interface TimeZoneSelectProps {
  label?: string;
  value: string;
  onChange: (zone: string) => void;
  id?: string;
  name?: string;
  helperText?: string;
  disabled?: boolean;
}

/** A dropdown of every time zone, grouped by region, each with its UTC offset. Typing a city's first letters jumps to it. */
export function TimeZoneSelect({ label = 'Time zone', value, onChange, id = 'timezone', name = 'timezone', helperText, disabled }: TimeZoneSelectProps) {
  // The offsets are the ones in force now (they differ by daylight saving). Rebuilt only when the saved value changes.
  // A store saved under an old alias (Asia/Calcutta) shows as its modern name (Asia/Kolkata); the saved value is untouched until changed.
  const shown = value ? modernZoneId(value) : '';
  const groups = useMemo(() => groupZones(allZoneIds(), new Date(), shown || null), [shown]);
  return (
    <Select id={id} name={name} label={label} value={shown} onChange={(e) => onChange(e.target.value)} helperText={helperText} disabled={disabled}>
      {shown === '' && <option value="">Not set (UTC)</option>}
      {groups.map((g) => (
        <optgroup key={g.region} label={g.region}>
          {g.zones.map((z) => (
            <option key={z.id} value={z.id}>{z.label}</option>
          ))}
        </optgroup>
      ))}
    </Select>
  );
}
