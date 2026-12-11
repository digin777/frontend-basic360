import { Button } from '@/components/ui/Button';

/**
 * The "Unsaved changes / Discard / Save" bar at the bottom of every settings card. One component so they all behave the
 * same: side by side from `sm`, and on a phone the notice sits above two equal-width buttons (no overflow, easy to tap).
 */
export function SectionFooter({
  dirty,
  saving,
  onDiscard,
  onSave,
  saveLabel = 'Save changes',
}: {
  dirty: boolean;
  saving: boolean;
  onDiscard: () => void;
  onSave: () => void;
  saveLabel?: string;
}) {
  return (
    <div className="mt-6 flex flex-col gap-3 border-t border-neutral-200 dark:border-neutral-700 pt-4 sm:flex-row sm:items-center sm:justify-end">
      {dirty && (
        <span role="status" className="text-xs text-warning-600 sm:mr-auto">
          Unsaved changes
        </span>
      )}
      <div className="grid grid-cols-2 gap-3 sm:flex">
        <Button type="button" variant="ghost" onClick={onDiscard} disabled={!dirty || saving}>
          Discard
        </Button>
        <Button type="button" onClick={onSave} isLoading={saving} disabled={!dirty}>
          {saveLabel}
        </Button>
      </div>
    </div>
  );
}
