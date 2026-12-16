/**
 * The list of time zones a store can choose from: every zone the browser knows, grouped by region and labelled with its
 * UTC offset right now, so "Asia/Kolkata (UTC+05:30)" can be found by its offset as well as its name.
 */

export interface ZoneOption {
  id: string;
  /** What the person reads in the list. */
  label: string;
  /** null when the browser cannot work the offset out. */
  offsetMinutes: number | null;
}

export interface ZoneGroup {
  region: string;
  zones: ZoneOption[];
}

/** Used when the browser cannot list its zones (older browsers). */
const FALLBACK_ZONES = [
  'UTC', 'Africa/Cairo', 'Africa/Johannesburg', 'Africa/Lagos', 'Africa/Nairobi',
  'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'America/Mexico_City', 'America/New_York', 'America/Sao_Paulo', 'America/Toronto',
  'Asia/Bangkok', 'Asia/Dhaka', 'Asia/Dubai', 'Asia/Hong_Kong', 'Asia/Jakarta', 'Asia/Karachi', 'Asia/Kolkata', 'Asia/Kuala_Lumpur', 'Asia/Manila',
  'Asia/Riyadh', 'Asia/Seoul', 'Asia/Shanghai', 'Asia/Singapore', 'Asia/Tokyo',
  'Australia/Melbourne', 'Australia/Perth', 'Australia/Sydney',
  'Europe/Berlin', 'Europe/Istanbul', 'Europe/London', 'Europe/Madrid', 'Europe/Moscow', 'Europe/Paris',
  'Pacific/Auckland',
];

/**
 * Browsers list a few well-known zones under their old names (Asia/Calcutta, Europe/Kiev ...). Both names mean the same zone, but
 * nobody looks for "Calcutta" when they want India, so the list shows the modern name.
 */
const MODERN_NAME: Record<string, string> = {
  'Asia/Calcutta': 'Asia/Kolkata',
  'Asia/Katmandu': 'Asia/Kathmandu',
  'Asia/Saigon': 'Asia/Ho_Chi_Minh',
  'Asia/Rangoon': 'Asia/Yangon',
  'Europe/Kiev': 'Europe/Kyiv',
  'America/Buenos_Aires': 'America/Argentina/Buenos_Aires',
  'America/Indianapolis': 'America/Indiana/Indianapolis',
  'Atlantic/Faeroe': 'Atlantic/Faroe',
  'Pacific/Ponape': 'Pacific/Pohnpei',
  'Pacific/Truk': 'Pacific/Chuuk',
};

/** The name to show for a zone id: the modern one when this browser understands it, otherwise the id as it is. */
export function modernZoneId(id: string): string {
  const modern = MODERN_NAME[id];
  return modern && zoneOffsetMinutes(modern, new Date(0)) !== null ? modern : id;
}

/** Every zone id the browser supports, under their modern names. */
export function allZoneIds(): string[] {
  let ids: string[] = [];
  try {
    ids = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('timeZone') ?? [];
  } catch {
    /* older browser: use the short list */
  }
  return Array.from(new Set((ids.length > 0 ? ids : FALLBACK_ZONES).map(modernZoneId)));
}

/** The zone's offset from UTC at `at`, in minutes (positive = ahead of UTC), or null for an id the browser does not know. */
export function zoneOffsetMinutes(id: string, at: Date): number | null {
  try {
    const part = new Intl.DateTimeFormat('en-US', { timeZone: id, timeZoneName: 'longOffset' })
      .formatToParts(at)
      .find((p) => p.type === 'timeZoneName')?.value;
    if (!part) return null;
    if (part === 'GMT' || part === 'UTC') return 0;
    const m = /^(?:GMT|UTC)([+−-])(\d{1,2})(?::?(\d{2}))?$/.exec(part);
    if (!m) return null;
    const minutes = Number(m[2]) * 60 + Number(m[3] ?? 0);
    return m[1] === '+' ? minutes : -minutes;
  } catch {
    return null; // RangeError: not a zone this browser knows
  }
}

/** 330 -> "UTC+05:30", -180 -> "UTC-03:00", 0 -> "UTC+00:00". */
export function formatOffset(minutes: number): string {
  const sign = minutes < 0 ? '-' : '+';
  const abs = Math.abs(minutes);
  const hh = String(Math.floor(abs / 60)).padStart(2, '0');
  const mm = String(abs % 60).padStart(2, '0');
  return `UTC${sign}${hh}:${mm}`;
}

/** "America/Argentina/Buenos_Aires" -> "America"; ids with no region ("UTC") go under "Other". */
export function regionOf(id: string): string {
  const i = id.indexOf('/');
  return i > 0 ? id.slice(0, i) : 'Other';
}

/** Reads "Argentina/Buenos Aires" for the part after the region; the whole id for a zone with no region. */
function readableName(id: string): string {
  const i = id.indexOf('/');
  return (i > 0 ? id.slice(i + 1) : id).replace(/_/g, ' ');
}

export function zoneOption(id: string, at: Date): ZoneOption {
  const offsetMinutes = zoneOffsetMinutes(id, at);
  return { id, offsetMinutes, label: offsetMinutes === null ? id : `${readableName(id)} (${formatOffset(offsetMinutes)})` };
}

/**
 * The zones grouped by region, regions in alphabetical order (with "Other", which holds UTC, last) and zones in alphabetical order
 * inside each. `current` is always in the list, even if the browser does not know it, so an unusual saved value is never lost.
 */
export function groupZones(ids: string[], at: Date, current?: string | null): ZoneGroup[] {
  const set = new Set(ids);
  set.add('UTC');
  if (current) set.add(current);
  const byRegion = new Map<string, ZoneOption[]>();
  for (const id of set) {
    const region = regionOf(id);
    const list = byRegion.get(region) ?? [];
    list.push(zoneOption(id, at));
    byRegion.set(region, list);
  }
  const groups = Array.from(byRegion, ([region, zones]) => ({
    region,
    zones: zones.sort((a, b) => a.label.localeCompare(b.label)),
  }));
  return groups.sort((a, b) => (a.region === 'Other' ? 1 : b.region === 'Other' ? -1 : a.region.localeCompare(b.region)));
}
