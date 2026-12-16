import { describe, expect, it } from 'vitest';
import { bucketLabel, changeLabel, compactMoney, hourLabel, methodLabel, niceMax, plainMoney, rangeFor, rangeProblem } from '../reportFormat';
import { csvCell, toCsv } from '../csv';

describe('rangeFor', () => {
  // 2026-12-16 is a Wednesday.
  it('builds each preset from the store-local today', () => {
    const t = '2026-12-16';
    expect(rangeFor('today', t)).toEqual({ from: t, to: t });
    expect(rangeFor('yesterday', t)).toEqual({ from: '2026-12-15', to: '2026-12-15' });
    expect(rangeFor('last7', t)).toEqual({ from: '2026-12-10', to: t });
    expect(rangeFor('last30', t)).toEqual({ from: '2026-11-17', to: t });
    expect(rangeFor('thisMonth', t)).toEqual({ from: '2026-12-01', to: t });
  });
  it('this week stops at today, last week is Monday to Sunday', () => {
    expect(rangeFor('thisWeek', '2026-12-16')).toEqual({ from: '2026-12-14', to: '2026-12-16' });
    expect(rangeFor('thisWeek', '2026-12-20')).toEqual({ from: '2026-12-14', to: '2026-12-20' });
    expect(rangeFor('lastWeek', '2026-12-16')).toEqual({ from: '2026-12-07', to: '2026-12-13' });
  });
  it('last month handles January, leap February and 30-day months', () => {
    expect(rangeFor('lastMonth', '2027-01-05')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(rangeFor('lastMonth', '2028-03-10')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(rangeFor('lastMonth', '2026-12-31')).toEqual({ from: '2026-11-01', to: '2026-11-30' });
  });
});

describe('rangeProblem', () => {
  it('accepts a good range and names every bad one', () => {
    expect(rangeProblem('2026-12-01', '2026-12-16')).toBeNull();
    expect(rangeProblem('', '2026-12-16')).toMatch(/Choose the dates/);
    expect(rangeProblem('2026-12-16', '2026-12-01')).toMatch(/before the first/);
    expect(rangeProblem('2026-1-1', '2026-12-01')).toMatch(/valid dates/);
    expect(rangeProblem('2025-12-16', '2026-12-16')).toBeNull(); // 366 days
    expect(rangeProblem('2025-12-15', '2026-12-16')).toMatch(/at most 366/); // 367 days
  });
});

describe('changeLabel', () => {
  it('shows a sign and one decimal; nothing to compare is not a percentage', () => {
    expect(changeLabel(12.5)).toEqual({ text: '+12.5%', direction: 'up' });
    expect(changeLabel(-3)).toEqual({ text: '-3.0%', direction: 'down' });
    expect(changeLabel(0)).toEqual({ text: '0%', direction: 'flat' });
    expect(changeLabel(null)).toEqual({ text: 'No earlier data', direction: 'none' });
    expect(changeLabel(undefined).direction).toBe('none');
    expect(changeLabel(Number.NaN).direction).toBe('none');
  });
});

describe('formatting', () => {
  it('hours, methods, money', () => {
    expect([hourLabel(0), hourLabel(9), hourLabel(12), hourLabel(13), hourLabel(23)]).toEqual(['12 am', '9 am', '12 pm', '1 pm', '11 pm']);
    expect([methodLabel('cash'), methodLabel('gift_card'), methodLabel('weird_thing'), methodLabel('')]).toEqual(['Cash', 'Gift card', 'Weird thing', 'Other']);
    expect([plainMoney(0), plainMoney(5), plainMoney(123456), plainMoney(-250)]).toEqual(['0.00', '0.05', '1234.56', '-2.50']);
    expect([compactMoney(0), compactMoney(1250), compactMoney(99900), compactMoney(125000), compactMoney(250000000), compactMoney(-125000)]).toEqual(['0', '12.5', '999', '1.3k', '2.5M', '-1.3k']);
  });
  it('bucket labels', () => {
    expect(bucketLabel('2026-12-07', 'day')).toBe('Dec 7');
    expect(bucketLabel('2026-12-01', 'month')).toBe('Dec 2026');
  });
  it('niceMax gives tidy ceilings and never 0', () => {
    expect([niceMax(0), niceMax(-5), niceMax(1), niceMax(7), niceMax(120), niceMax(2600), niceMax(5100)]).toEqual([1, 1, 1, 10, 200, 5000, 10000]);
    for (const v of [3, 17, 99, 101, 4999, 123456]) expect(niceMax(v)).toBeGreaterThanOrEqual(v);
  });
});

describe('csv', () => {
  it('guards spreadsheet formulas and quotes awkward cells', () => {
    expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(csvCell('+1')).toBe("'+1");
    expect(csvCell('-1')).toBe("'-1");
    expect(csvCell('@x')).toBe("'@x");
    expect(csvCell('plain')).toBe('plain');
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('line\nbreak')).toBe('"line\nbreak"');
    expect(csvCell(null)).toBe('');
    expect(csvCell(0)).toBe('0');
    expect(csvCell(12.5)).toBe('12.5');
  });
  it('a quoted formula stays safe', () => {
    expect(csvCell('=HYPERLINK("x","y")')).toBe('"\'=HYPERLINK(""x"",""y"")"');
  });
  it('writes a byte-order mark and one line per row', () => {
    expect(toCsv([['a', 'b'], [1, 'c,d']])).toBe('﻿a,b\n1,"c,d"\n');
  });
});
