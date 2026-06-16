'use client';

import { use, useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function InventoryProductRedirect({
  params,
}: {
  params: Promise<{ id: string; productId: string }>;
}) {
  const { productId } = use(params);
  const router = useRouter();

  useEffect(() => {
    router.replace(`/products/${productId}`);
  }, [productId, router]);

  return null;
}
