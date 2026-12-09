/**
 * Does someone holding `keys` (or everything, when `all`) have `permission`? Pure, so it can be tested on its own.
 *
 * `resource.manage` is the "full access" umbrella. For showing or hiding buttons it is also true when the user holds
 * any single WRITE action of that resource (create / update / delete ...), so a role with only "create" still sees the
 * Add button. `.view` never counts: holding read access must not make write buttons appear.
 * The API checks the exact action; this is only about what the page shows.
 */
export function hasPermission(all: boolean, keys: ReadonlySet<string>, permission: string): boolean {
  if (all || keys.has(permission)) return true;
  if (!permission.endsWith('.manage')) return false;
  const prefix = permission.slice(0, -'manage'.length);
  for (const k of keys) if (k.startsWith(prefix) && !k.endsWith('.view')) return true;
  return false;
}
