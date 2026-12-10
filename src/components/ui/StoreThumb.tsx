'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Building2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StoreThumbProps {
  /** The store's uploaded logo or picture; when missing or broken the default tile is shown. */
  src?: string | null;
  alt?: string;
  className?: string;
  /** What to show without an image. Defaults to a building icon. */
  fallback?: ReactNode;
}

/** Square store picture with a default tile (building icon on the brand gradient) as the fallback. */
export function StoreThumb({ src, alt = '', className, fallback }: StoreThumbProps) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);

  return (
    <span
      className={cn(
        'relative inline-flex h-10 w-10 flex-shrink-0 items-center justify-center overflow-hidden rounded-xl',
        'bg-gradient-to-br from-primary-500 to-primary-600 text-white',
        className,
      )}
    >
      {src && !failed ? (
        // Plain <img>: uploads live on the storage host, which next/image would need configured.
        <img src={src} alt={alt} className="h-full w-full object-cover bg-white" onError={() => setFailed(true)} />
      ) : (
        fallback ?? <Building2 className="h-5 w-5" aria-hidden="true" />
      )}
    </span>
  );
}
