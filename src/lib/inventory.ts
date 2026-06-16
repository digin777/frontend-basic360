/** User-facing batch label (hides internal DEFAULT / DEFAULT-{uuid} lot keys). */
export function formatBatchLabel(batch: {
  batchNumber?: string | null;
  lotNumber?: string | null;
}): string {
  const raw = batch.batchNumber ?? batch.lotNumber;
  if (!raw) return '—';
  if (raw === 'DEFAULT' || /^DEFAULT-[0-9a-f-]{36}$/i.test(raw)) return 'Default batch';
  return raw;
}

export function isDefaultBatchLot(lotNumber?: string | null): boolean {
  if (!lotNumber) return false;
  return lotNumber === 'DEFAULT' || /^DEFAULT-[0-9a-f-]{36}$/i.test(lotNumber);
}
