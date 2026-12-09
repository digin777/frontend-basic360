'use client';

import { useRef, useState } from 'react';

const MM_TO_PX = 3.78;

/** Renders bill HTML exactly as the printer will (an isolated iframe), at the paper's real width. */
export function ReceiptPreview({ html, widthMm, scale = 1, maxHeight }: { html: string; widthMm: number; scale?: number; maxHeight?: number }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(420);
  const width = Math.round(widthMm * MM_TO_PX);

  return (
    <div
      className="overflow-hidden rounded-lg border border-neutral-200 bg-white shadow-sm"
      style={{ width: width * scale, height: Math.min(height, maxHeight ?? Infinity) * scale }}
    >
      <iframe
        ref={ref}
        title="Bill preview"
        srcDoc={html}
        sandbox="allow-same-origin"
        scrolling="no"
        style={{ width, height, border: 0, transform: `scale(${scale})`, transformOrigin: 'top left', pointerEvents: 'none' }}
        onLoad={() => {
          const doc = ref.current?.contentDocument;
          if (doc) setHeight(Math.max(200, doc.documentElement.scrollHeight));
        }}
      />
    </div>
  );
}
