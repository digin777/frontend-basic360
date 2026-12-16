'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { getErrorMessage } from '@/lib/api/index';

/**
 * Loads a report and keeps only the answer to the LATEST request, so quickly changing the period never shows an older answer
 * after a newer one. `skip` (for example a bad date range) loads nothing. `everyMs` re-reads on a timer while the tab is visible.
 */
export function useReport<T>(fetcher: () => Promise<{ data?: T | null }>, deps: ReadonlyArray<unknown>, opts: { skip?: boolean; everyMs?: number } = {}) {
  const { error: showError } = useToast();
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(!opts.skip);
  const [failed, setFailed] = useState(false);
  const seq = useRef(0);
  const fetchRef = useRef(fetcher);
  fetchRef.current = fetcher;

  const load = useCallback(async (quiet = false) => {
    if (opts.skip) { setLoading(false); return; }
    const mine = ++seq.current;
    if (!quiet) setLoading(true);
    try {
      const res = await fetchRef.current();
      if (mine !== seq.current) return;
      setData(res.data ?? null);
      setFailed(false);
    } catch (err) {
      if (mine !== seq.current) return;
      setFailed(true);
      if (!quiet) showError('Could not load the report', getErrorMessage(err));
    } finally {
      if (mine === seq.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opts.skip, showError]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void load(); }, [load, ...deps]);

  useEffect(() => {
    if (!opts.everyMs || opts.skip) return;
    const tick = () => { if (document.visibilityState === 'visible') void load(true); };
    const t = setInterval(tick, opts.everyMs);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick); };
  }, [opts.everyMs, opts.skip, load]);

  return { data, loading, failed, reload: () => load() };
}
