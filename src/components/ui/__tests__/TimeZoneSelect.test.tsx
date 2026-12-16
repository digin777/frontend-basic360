import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { TimeZoneSelect } from '../TimeZoneSelect';

afterEach(cleanup);

const select = () => screen.getByLabelText('Time zone') as HTMLSelectElement;
const optionIds = () => Array.from(select().querySelectorAll('option')).map((o) => o.value);

describe('TimeZoneSelect', () => {
  it('is a real list of every zone, grouped by region, with each zone showing its UTC offset', () => {
    render(<TimeZoneSelect value="Asia/Tokyo" onChange={() => {}} />);
    const regions = Array.from(select().querySelectorAll('optgroup')).map((g) => g.label);
    expect(regions).toEqual([...regions].sort((a, b) => (a === 'Other' ? 1 : b === 'Other' ? -1 : a.localeCompare(b))));
    for (const r of ['Africa', 'America', 'Asia', 'Australia', 'Europe', 'Pacific']) expect(regions).toContain(r);
    expect(optionIds().length).toBeGreaterThan(300);
    const tokyo = Array.from(select().querySelectorAll('option')).find((o) => o.value === 'Asia/Tokyo')!;
    expect(tokyo.textContent).toBe('Tokyo (UTC+09:00)');
  });

  it('shows the current zone as the selected one', () => {
    render(<TimeZoneSelect value="Europe/London" onChange={() => {}} />);
    expect(select().value).toBe('Europe/London');
  });

  it('India is found as Kolkata, and a store saved under the old name Asia/Calcutta shows Kolkata as selected', () => {
    render(<TimeZoneSelect value="Asia/Calcutta" onChange={() => {}} />);
    expect(select().value).toBe('Asia/Kolkata');
    expect(select().selectedOptions[0].textContent).toBe('Kolkata (UTC+05:30)');
    expect(optionIds()).not.toContain('Asia/Calcutta');
    expect(optionIds().filter((v) => v === 'Asia/Kolkata')).toHaveLength(1);
  });

  it('choosing a zone reports exactly that zone id', () => {
    const onChange = vi.fn();
    render(<TimeZoneSelect value="UTC" onChange={onChange} />);
    fireEvent.change(select(), { target: { value: 'Pacific/Auckland' } });
    expect(onChange).toHaveBeenCalledWith('Pacific/Auckland');
  });

  it('keeps working as a controlled field: the new choice is what the list then shows', () => {
    function Host() {
      const [z, setZ] = useState('UTC');
      return <TimeZoneSelect value={z} onChange={setZ} />;
    }
    render(<Host />);
    fireEvent.change(select(), { target: { value: 'America/Sao_Paulo' } });
    expect(select().value).toBe('America/Sao_Paulo');
  });

  it('a saved zone the browser does not know is kept and selected, not replaced by the first one in the list', () => {
    render(<TimeZoneSelect value="Mars/Olympus" onChange={() => {}} />);
    expect(select().value).toBe('Mars/Olympus');
  });

  it('a store with no zone set shows "Not set (UTC)" instead of silently picking the first zone', () => {
    render(<TimeZoneSelect value="" onChange={() => {}} />);
    expect(select().value).toBe('');
    expect(select().selectedOptions[0].textContent).toBe('Not set (UTC)');
  });

  it('shows the helper text and can be disabled', () => {
    render(<TimeZoneSelect value="UTC" onChange={() => {}} helperText="All shifts use this zone." disabled />);
    expect(screen.getByText('All shifts use this zone.')).toBeTruthy();
    expect(select().disabled).toBe(true);
  });
});
