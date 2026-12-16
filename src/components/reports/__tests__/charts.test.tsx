import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { BarChart, DeltaChip, ShareRow, StatCard } from '../charts';

afterEach(cleanup);

const fmt = (v: number) => `$${(v / 100).toFixed(2)}`;

describe('DeltaChip', () => {
  it('up is green with an arrow and a sign, down is red, none says so', () => {
    const { container, rerender } = render(<DeltaChip change={12.5} />);
    expect(screen.getByText('+12.5%')).toBeTruthy();
    expect(container.querySelector('span span')?.className).toMatch(/success/);
    rerender(<DeltaChip change={-4} />);
    expect(screen.getByText('-4.0%')).toBeTruthy();
    expect(container.querySelector('span span')?.className).toMatch(/error/);
    rerender(<DeltaChip change={null} />);
    expect(screen.getByText('No earlier data')).toBeTruthy();
  });
  it('inverse: a rise is bad (for example refunds)', () => {
    const { container } = render(<DeltaChip change={10} inverse />);
    expect(container.querySelector('span span')?.className).toMatch(/error/);
  });
});

describe('StatCard', () => {
  it('shows label, value, change and hint', () => {
    render(<StatCard label="Sales" value="$10.00" change={5} changeLabel="vs before" hint="with tax" />);
    expect(screen.getByText('Sales')).toBeTruthy();
    expect(screen.getByText('$10.00')).toBeTruthy();
    expect(screen.getByText('+5.0%')).toBeTruthy();
    expect(screen.getByText('with tax')).toBeTruthy();
  });
});

describe('BarChart', () => {
  const data = [
    { key: 'a', label: 'Dec 1', value: 1000, detail: ['2 sales'] },
    { key: 'b', label: 'Dec 2', value: 0 },
    { key: 'c', label: 'Dec 3', value: 2500, partial: true, compare: 1800 },
  ];
  it('names every bar for assistive tech, with the value, and marks an unfinished period', () => {
    render(<BarChart data={data} ariaLabel="Net sales by day" format={fmt} compareLabel="Before" />);
    expect(screen.getByRole('group', { name: 'Net sales by day' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Dec 1: $10.00' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Dec 2: $0.00' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Dec 3: $25.00 (not over yet)' })).toBeTruthy();
  });
  it('shows the figures for a bar on hover and on focus, and hides them again', () => {
    render(<BarChart data={data} ariaLabel="x" format={fmt} compareLabel="Before" />);
    expect(screen.queryByRole('tooltip')).toBeNull();
    fireEvent.mouseEnter(screen.getByRole('button', { name: 'Dec 1: $10.00' }));
    expect(screen.getByRole('tooltip').textContent).toMatch(/Dec 1/);
    expect(screen.getByRole('tooltip').textContent).toMatch(/2 sales/);
    fireEvent.mouseLeave(screen.getByRole('button', { name: 'Dec 1: $10.00' }));
    expect(screen.queryByRole('tooltip')).toBeNull();
    fireEvent.focus(screen.getByRole('button', { name: 'Dec 3: $25.00 (not over yet)' }));
    expect(screen.getByRole('tooltip').textContent).toMatch(/Before: \$18\.00/);
    fireEvent.blur(screen.getByRole('button', { name: 'Dec 3: $25.00 (not over yet)' }));
    expect(screen.queryByRole('tooltip')).toBeNull();
  });
  it('an all-zero chart still draws (no division by zero) and an empty one does not crash', () => {
    const { container, rerender } = render(<BarChart data={[{ key: 'a', label: 'A', value: 0 }]} ariaLabel="z" format={fmt} />);
    expect(container.innerHTML).not.toMatch(/NaN|Infinity/);
    rerender(<BarChart data={[]} ariaLabel="z" format={fmt} />);
    expect(container.innerHTML).not.toMatch(/NaN|Infinity/);
  });
  it('bars never exceed the plot height', () => {
    const { container } = render(<BarChart data={data} ariaLabel="x" format={fmt} />);
    const heights = Array.from(container.querySelectorAll<HTMLElement>('button > span[style]')).map((s) => parseFloat(s.style.height));
    expect(heights.length).toBeGreaterThan(0);
    for (const h of heights) expect(h).toBeLessThanOrEqual(100);
  });
});

describe('ShareRow', () => {
  it('clamps the share bar into 0..100', () => {
    const { container, rerender } = render(<ul><ShareRow name="Cash" value="$1" share={140} /></ul>);
    expect((container.querySelector('[style]') as HTMLElement).style.width).toBe('100%');
    rerender(<ul><ShareRow name="Cash" value="$1" share={-5} /></ul>);
    expect((container.querySelector('[style]') as HTMLElement).style.width).toBe('0%');
  });
});
