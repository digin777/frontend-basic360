'use client';

import { Button } from './Button';
import type { PaginationMeta } from '@/lib/api/pagination';

export const Pagination = ({
  pagination,
  onPageChange,
}: {
  pagination?: PaginationMeta;
  onPageChange: (page: number) => void;
}) => {
  if (!pagination || pagination.pages <= 1) return null;
  return (
    <div className="flex items-center justify-between px-6 py-4 border-t border-neutral-200 dark:border-neutral-700">
      <p className="text-sm text-neutral-500">
        Page {pagination.page} of {pagination.pages} · {pagination.total} total
      </p>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={!pagination.hasPrev} onClick={() => onPageChange(pagination.page - 1)}>
          Previous
        </Button>
        <Button variant="outline" size="sm" disabled={!pagination.hasNext} onClick={() => onPageChange(pagination.page + 1)}>
          Next
        </Button>
      </div>
    </div>
  );
};
