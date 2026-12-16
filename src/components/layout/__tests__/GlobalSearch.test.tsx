import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const push = vi.fn();
let allowed: (p: string) => boolean = () => true;
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/context/PermissionsContext', () => ({
  usePermissions: () => ({ canAccess: (p: string) => allowed(p), canUseStore: () => true }),
}));
const getAll = vi.fn();
vi.mock('@/lib/api/stores', () => ({ storeApi: { getAll: (...a: unknown[]) => getAll(...a) } }));

import { GlobalSearch } from '../GlobalSearch';

beforeEach(() => {
  push.mockReset(); getAll.mockReset(); allowed = () => true;
  getAll.mockResolvedValue({ data: { data: [{ id: 's1', name: 'Main Store', displayName: null, storeCode: 'M1' }] } });
});
afterEach(cleanup);

const box = () => screen.getByRole('combobox');
// jsdom has no layout, so offsetParent is null; pretend the input is visible for the Ctrl+K test.
const visible = () => Object.defineProperty(HTMLElement.prototype, 'offsetParent', { configurable: true, get() { return document.body; } });

describe('GlobalSearch', () => {
  it('shows nothing until something is typed', () => {
    render(<GlobalSearch />);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('suggests matching menus grouped by their section', async () => {
    const user = userEvent.setup();
    render(<GlobalSearch />);
    await user.type(box(), 'prod');
    expect(screen.getByRole('group', { name: 'Catalog' })).toBeTruthy();
    expect(screen.getByRole('option', { name: /Products/ })).toBeTruthy();
  });

  it('lists a store\'s sub-pages under the store', async () => {
    const user = userEvent.setup();
    render(<GlobalSearch />);
    await user.click(box());
    await waitFor(() => expect(getAll).toHaveBeenCalled());
    await user.type(box(), 'inventory');
    await waitFor(() => expect(screen.getByRole('group', { name: 'Stores › Main Store' })).toBeTruthy());
  });

  it('navigates and resets when a suggestion is clicked', async () => {
    const user = userEvent.setup();
    render(<GlobalSearch />);
    await user.type(box(), 'tax');
    await user.click(screen.getByRole('option', { name: /Tax Rates/ }));
    expect(push).toHaveBeenCalledWith('/tax-rates');
    expect((box() as HTMLInputElement).value).toBe('');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('Enter opens the first suggestion; arrows move the highlight', async () => {
    const user = userEvent.setup();
    render(<GlobalSearch />);
    await user.type(box(), 's');
    const opts = screen.getAllByRole('option');
    expect(opts[0].getAttribute('aria-selected')).toBe('true');
    await user.keyboard('{ArrowDown}');
    expect(screen.getAllByRole('option')[1].getAttribute('aria-selected')).toBe('true');
    await user.keyboard('{ArrowUp}{ArrowUp}'); // wraps to the last
    expect(screen.getAllByRole('option').at(-1)!.getAttribute('aria-selected')).toBe('true');
    await user.keyboard('{ArrowDown}{Enter}');
    expect(push).toHaveBeenCalledTimes(1);
  });

  it('Escape closes the list and clears the text', async () => {
    const user = userEvent.setup();
    render(<GlobalSearch />);
    await user.type(box(), 'prod');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect((box() as HTMLInputElement).value).toBe('');
  });

  it('says so when nothing matches, and Enter then does nothing', async () => {
    const user = userEvent.setup();
    render(<GlobalSearch />);
    await user.type(box(), 'zzzz');
    expect(screen.getByText(/No matches/)).toBeTruthy();
    await user.keyboard('{Enter}');
    expect(push).not.toHaveBeenCalled();
  });

  it('never suggests a screen the person may not open', async () => {
    allowed = (p) => p !== '/users';
    const user = userEvent.setup();
    render(<GlobalSearch />);
    await user.type(box(), 'users');
    expect(screen.queryByRole('option', { name: /^Users/ })).toBeNull();
  });

  it('does not load stores for someone without stores access', async () => {
    allowed = (p) => !p.startsWith('/stores');
    const user = userEvent.setup();
    render(<GlobalSearch />);
    await user.click(box());
    expect(getAll).not.toHaveBeenCalled();
  });

  it('a failed store load leaves the menu search working', async () => {
    getAll.mockRejectedValue(new Error('down'));
    const user = userEvent.setup();
    render(<GlobalSearch />);
    await user.type(box(), 'prod');
    expect(screen.getByRole('option', { name: /Products/ })).toBeTruthy();
  });

  it('Ctrl+K focuses and selects the input, and stops the browser\'s own shortcut', () => {
    visible();
    render(<GlobalSearch />);
    const ev = new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, cancelable: true });
    window.dispatchEvent(ev);
    expect(document.activeElement).toBe(box());
    expect(ev.defaultPrevented).toBe(true);
  });

  it('ignores Ctrl+Shift+K and plain k', () => {
    visible();
    render(<GlobalSearch />);
    const a = new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, shiftKey: true, cancelable: true });
    const b = new KeyboardEvent('keydown', { key: 'k', cancelable: true });
    window.dispatchEvent(a); window.dispatchEvent(b);
    expect(a.defaultPrevented || b.defaultPrevented).toBe(false);
  });

  it('clicking outside closes the list', async () => {
    const user = userEvent.setup();
    render(<div><GlobalSearch /><button>other</button></div>);
    await user.type(box(), 'prod');
    expect(screen.getByRole('listbox')).toBeTruthy();
    fireEvent.mouseDown(screen.getByText('other'));
    expect(screen.queryByRole('listbox')).toBeNull();
  });
});
