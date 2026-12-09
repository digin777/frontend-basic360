'use client';

import { Lock } from 'lucide-react';

/** Explains why create/edit/delete controls are missing, so it never looks like the feature is absent. */
export const ReadOnlyNotice = ({ what }: { what: string }) => (
  <p role="status" className="flex items-center gap-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 px-4 py-3 text-sm text-neutral-600 dark:text-neutral-300">
    <Lock className="h-4 w-4 flex-shrink-0" />
    You have view-only access to {what}. Ask a tenant owner, Admin or Manager to add, edit or delete them.
  </p>
);
