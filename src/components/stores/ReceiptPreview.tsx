'use client';

import { useEffect, useRef, useState } from 'react';

const MM_TO_PX = 3.78;

/** Renders bill HTML exactly as the printer will (an isolated iframe), at the paper's real width. */
export function ReceiptPreview({ html, widthMm, scale = 1, maxHeight, fit = false }: { html: string; widthMm: number; scale?: number; maxHeight?: number; fit?: boolean }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(420);
  const [available, setAvailable] = useState<number | null>(null);
  const width = Math.round(widthMm * MM_TO_PX);

  // `fit`: never wider than the space it sits in (a phone, or a card in a narrow column), so the bill is never cut off.
  useEffect(() => {
    if (!fit || !wrap.current) return;
    const ro = new ResizeObserver(([entry]) => setAvailable(entry.contentRect.width));
    ro.observe(wrap.current);
    return () => ro.disconnect();
  }, [fit]);
  const effective = fit && available ? Math.min(scale, available / width) : scale;

  const box = (
    <div
      className="overflow-hidden rounded-lg border border-neutral-200 bg-white shadow-sm"
      style={{ width: width * effective, height: Math.min(height, maxHeight ?? Infinity) * effective }}
    >
      <iframe
        ref={ref}
        title="Bill preview"
        srcDoc={html}
        sandbox="allow-same-origin"
        scrolling="no"
        style={{ width, height, border: 0, transform: `scale(${effective})`, transformOrigin: 'top left', pointerEvents: 'none' }}
        onLoad={() => {
          const doc = ref.current?.contentDocument;
          if (doc) setHeight(Math.max(200, doc.documentElement.scrollHeight));
        }}
      />
    </div>
  );
  return fit ? <div ref={wrap} className="flex w-full justify-center">{box}</div> : box;
}
