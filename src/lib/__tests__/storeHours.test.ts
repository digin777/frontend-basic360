import { describe, expect, it } from 'vitest';
import { describeRosterEffect, formatDateRange, rangesProblem, storeDayLabel, toInput } from '../storeHours';

const none = { removed: 0, regenerated: 0, kept: { manual: 0, started: 0, worked: 0, repeating: 0 } };

describe('rangesProblem', () => {
  it('accepts one period, a split day and touching periods', () => {
    expect(rangesProblem([{ open: '10:00', close: '14:00' }])).toBeNull();
    expect(rangesProblem([{ open: '16:00', close: '20:00' }, { open: '08:00', close: '12:00' }])).toBeNull();
    expect(rangesProblem([{ open: '08:00', close: '12:00' }, { open: '12:00', close: '16:00' }])).toBeNull();
  });
  it('explains what is wrong', () => {
    expect(rangesProblem([])).toMatch(/Add the hours/);
    expect(rangesProblem([{ open: '', close: '12:00' }])).toMatch(/Fill in/);
    expect(rangesProblem([{ open: '14:00', close: '10:00' }])).toMatch(/close after it opens/);
    expect(rangesProblem([{ open: '10:00', close: '10:00' }])).toMatch(/close after it opens/);
    expect(rangesProblem([{ open: '08:00', close: '12:00' }, { open: '11:00', close: '15:00' }])).toMatch(/overlap/);
  });
});

describe('formatDateRange', () => {
  it('shows one day, a range in one year, and a range across years', () => {
    expect(formatDateRange('2026-12-25', '2026-12-25')).toMatch(/25.*2026|2026.*25/);
    expect(formatDateRange('2026-12-24', '2026-12-26')).toContain('–');
    expect(formatDateRange('2026-12-30', '2027-01-02')).toMatch(/2026.*2027/);
  });
  it('never shifts a date with the viewer time zone', () => {
    expect(formatDateRange('2026-03-01', '2026-03-01')).toMatch(/1/);
    expect(formatDateRange('2026-03-01', '2026-03-01')).not.toMatch(/28|Feb/);
  });
});

describe('describeRosterEffect', () => {
  it('warns about shifts outside special hours, and says nothing when there are none', () => {
    const base = { removed: 0, kept: { manual: 0, started: 0, worked: 0, repeating: 0 }, regenerated: 0 };
    expect(describeRosterEffect({ ...base, outside: { count: 0, examples: [] } })).toBeNull();
    expect(describeRosterEffect({ ...base, outside: { count: 1, examples: [{ date: '2026-12-24', from: '07:00', to: '15:00' }] } }, true))
      .toBe('Warning: 1 planned shift starts or ends outside the open hours and stays as planned (for example 2026-12-24, 07:00–15:00). Move it on the roster if the store will be closed then.');
    expect(describeRosterEffect({ ...base, removed: 2, outside: { count: 3, examples: [] } }))
      .toMatch(/^2 repeating shifts taken off the roster; Warning: 3 planned shifts start or end outside the open hours and stay as planned\. Move them/);
  });

  it('says nothing when nothing happens', () => {
    expect(describeRosterEffect(none)).toBeNull();
    expect(describeRosterEffect(null)).toBeNull();
    expect(describeRosterEffect(undefined)).toBeNull();
  });
  it('words a forecast and a result differently', () => {
    expect(describeRosterEffect({ ...none, removed: 3 }, true)).toBe('3 repeating shifts will be taken off the roster.');
    expect(describeRosterEffect({ ...none, removed: 1 })).toBe('1 repeating shift taken off the roster.');
    expect(describeRosterEffect({ ...none, regenerated: 2 })).toBe('2 repeating shifts planned again.');
  });
  it('explains the shifts that stay', () => {
    const t = describeRosterEffect({ removed: 2, regenerated: 0, kept: { manual: 1, started: 0, worked: 1, repeating: 0 } }, true)!;
    expect(t).toMatch(/2 repeating shifts will be taken off/);
    expect(t).toMatch(/2 shifts stay \(1 planned by hand, 1 already worked\)/);
  });
});

describe('storeDayLabel and toInput', () => {
  const day = { date: '2026-12-25', status: 'closed' as const, source: 'exception' as const, name: 'Christmas', note: null, ranges: [] };
  it('labels a closure and special hours, and ignores ordinary days', () => {
    expect(storeDayLabel(day)).toBe('Closed today: Christmas');
    expect(storeDayLabel({ ...day, name: null })).toBe('Closed today');
    expect(storeDayLabel({ ...day, status: 'open', ranges: [{ open: '10:00', close: '14:00' }] })).toBe('Christmas: open 10:00–14:00 today, closed the rest of the day');
    expect(storeDayLabel({ ...day, source: 'weekly' })).toBeNull();
    expect(storeDayLabel(null)).toBeNull();
  });
  it('only passes valid times to a time input', () => {
    expect(toInput('09:30')).toBe('09:30');
    expect(toInput('9:30')).toBe('');
    expect(toInput('')).toBe('');
  });
});
