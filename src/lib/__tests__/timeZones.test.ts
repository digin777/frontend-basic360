import { describe, expect, it } from 'vitest';
import { allZoneIds, formatOffset, groupZones, modernZoneId, regionOf, zoneOffsetMinutes, zoneOption } from '../timeZones';

const WINTER = new Date('2026-01-15T12:00:00Z');
const SUMMER = new Date('2026-07-15T12:00:00Z');

describe('offsets', () => {
  it('reads whole, half and quarter hour zones, ahead and behind UTC', () => {
    expect(zoneOffsetMinutes('UTC', WINTER)).toBe(0);
    expect(zoneOffsetMinutes('Asia/Kolkata', WINTER)).toBe(330);
    expect(zoneOffsetMinutes('Asia/Kathmandu', WINTER)).toBe(345);
    expect(zoneOffsetMinutes('America/Sao_Paulo', WINTER)).toBe(-180);
    expect(zoneOffsetMinutes('Pacific/Auckland', WINTER)).toBe(13 * 60);
  });

  it('follows daylight saving: the same zone has a different offset in summer', () => {
    expect(zoneOffsetMinutes('America/New_York', WINTER)).toBe(-300);
    expect(zoneOffsetMinutes('America/New_York', SUMMER)).toBe(-240);
    expect(zoneOffsetMinutes('Europe/London', WINTER)).toBe(0);
    expect(zoneOffsetMinutes('Europe/London', SUMMER)).toBe(60);
    expect(zoneOffsetMinutes('Asia/Kolkata', SUMMER)).toBe(330); // no daylight saving
  });

  it('gives null for something that is not a zone, instead of throwing', () => {
    expect(zoneOffsetMinutes('Not/AZone', WINTER)).toBeNull();
    expect(zoneOffsetMinutes('', WINTER)).toBeNull();
  });

  it('writes offsets the way people read them', () => {
    expect(formatOffset(330)).toBe('UTC+05:30');
    expect(formatOffset(-180)).toBe('UTC-03:00');
    expect(formatOffset(0)).toBe('UTC+00:00');
    expect(formatOffset(-570)).toBe('UTC-09:30');
    expect(formatOffset(345)).toBe('UTC+05:45');
  });
});

describe('labels', () => {
  it('shows the city and the offset, not the underscores', () => {
    expect(zoneOption('Asia/Kolkata', WINTER).label).toBe('Kolkata (UTC+05:30)');
    expect(zoneOption('America/Argentina/Buenos_Aires', WINTER).label).toBe('Argentina/Buenos Aires (UTC-03:00)');
    expect(zoneOption('America/New_York', SUMMER).label).toBe('New York (UTC-04:00)');
    expect(zoneOption('UTC', WINTER).label).toBe('UTC (UTC+00:00)');
  });

  it('an unknown id is shown as it is, never hidden', () => {
    const o = zoneOption('Mars/Olympus', WINTER);
    expect(o.label).toBe('Mars/Olympus');
    expect(o.offsetMinutes).toBeNull();
  });

  it('puts a zone under its region', () => {
    expect(regionOf('Asia/Kolkata')).toBe('Asia');
    expect(regionOf('America/Argentina/Buenos_Aires')).toBe('America');
    expect(regionOf('UTC')).toBe('Other');
  });
});

describe('the grouped list', () => {
  const groups = groupZones(['Europe/Paris', 'Asia/Tokyo', 'Asia/Kolkata', 'Africa/Cairo', 'America/New_York'], WINTER);

  it('has the regions in alphabetical order, with the zones inside in alphabetical order', () => {
    expect(groups.map((g) => g.region)).toEqual(['Africa', 'America', 'Asia', 'Europe', 'Other']);
    expect(groups.find((g) => g.region === 'Asia')!.zones.map((z) => z.id)).toEqual(['Asia/Kolkata', 'Asia/Tokyo']);
  });

  it('always has UTC, last', () => {
    const other = groups[groups.length - 1];
    expect(other.region).toBe('Other');
    expect(other.zones.map((z) => z.id)).toContain('UTC');
  });

  it('keeps a saved value the browser does not know, so it is not silently replaced on save', () => {
    const g = groupZones(['Asia/Tokyo'], WINTER, 'Asia/Calcutta_Old');
    expect(g.flatMap((x) => x.zones).map((z) => z.id)).toContain('Asia/Calcutta_Old');
    const h = groupZones(['Asia/Tokyo'], WINTER, 'Weird');
    expect(h.find((x) => x.region === 'Other')!.zones.map((z) => z.id)).toContain('Weird');
  });

  it('lists a zone once even when it is also the current value', () => {
    const g = groupZones(['Asia/Tokyo', 'Asia/Kolkata'], WINTER, 'Asia/Kolkata');
    expect(g.flatMap((x) => x.zones).filter((z) => z.id === 'Asia/Kolkata')).toHaveLength(1);
  });
});

describe('old zone names', () => {
  it('shows the modern name for the well-known renamed zones', () => {
    expect(modernZoneId('Asia/Calcutta')).toBe('Asia/Kolkata');
    expect(modernZoneId('Europe/Kiev')).toBe('Europe/Kyiv');
    expect(modernZoneId('America/Buenos_Aires')).toBe('America/Argentina/Buenos_Aires');
    expect(modernZoneId('Asia/Saigon')).toBe('Asia/Ho_Chi_Minh');
  });

  it('leaves every other id alone, including ones it has never heard of', () => {
    expect(modernZoneId('Asia/Kolkata')).toBe('Asia/Kolkata');
    expect(modernZoneId('Europe/London')).toBe('Europe/London');
    expect(modernZoneId('UTC')).toBe('UTC');
    expect(modernZoneId('Mars/Olympus')).toBe('Mars/Olympus');
    expect(modernZoneId('')).toBe('');
  });

  it('the old and the new name mean the same time', () => {
    expect(zoneOffsetMinutes('Asia/Calcutta', SUMMER)).toBe(zoneOffsetMinutes('Asia/Kolkata', SUMMER));
    expect(zoneOffsetMinutes('Europe/Kiev', WINTER)).toBe(zoneOffsetMinutes('Europe/Kyiv', WINTER));
  });

  it('the list has India once, as Kolkata, and no Calcutta', () => {
    const ids = allZoneIds();
    expect(ids).toContain('Asia/Kolkata');
    expect(ids).not.toContain('Asia/Calcutta');
    expect(ids.filter((i) => i === 'Asia/Kolkata')).toHaveLength(1);
  });

  it('a store saved as Asia/Calcutta is shown as Kolkata and not listed twice', () => {
    const g = groupZones(allZoneIds(), WINTER, modernZoneId('Asia/Calcutta')).flatMap((x) => x.zones);
    expect(g.filter((z) => z.label.startsWith('Kolkata'))).toHaveLength(1);
    expect(g.some((z) => z.id === 'Asia/Calcutta')).toBe(false);
  });
});

describe('what this browser offers', () => {
  it('lists the zones a store would pick, each with a readable offset', () => {
    const ids = allZoneIds();
    expect(ids.length).toBeGreaterThan(30);
    for (const id of ['Asia/Kolkata', 'Europe/London', 'America/New_York', 'Australia/Sydney']) expect(ids).toContain(id);
    const all = groupZones(ids, WINTER).flatMap((g) => g.zones);
    expect(all.every((z) => z.offsetMinutes !== null)).toBe(true);
    expect(new Set(all.map((z) => z.id)).size).toBe(all.length);
  });
});
