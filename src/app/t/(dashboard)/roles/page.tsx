'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { TableSkeleton } from '@/components/ui/Loading';
import { accessApi, type AccessRole, type PermissionModule } from '@/lib/api/access';
import { getErrorMessage } from '@/lib/api/index';
import { useCan, usePermissions } from '@/context/PermissionsContext';
import { Plus, MoreVertical, Shield, Pencil, Copy, Trash2, Eye, Lock, RotateCcw } from 'lucide-react';

const TH = 'px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500';

type Editor = { mode: 'create' | 'edit' | 'view'; role?: AccessRole; cloneOf?: AccessRole } | null;

export default function RolesPage() {
  const { success, error: showError } = useToast();
  const { can, refresh } = usePermissions();
  const canManage = useCan('roles.manage');

  const [roles, setRoles] = useState<AccessRole[]>([]);
  const [modules, setModules] = useState<PermissionModule[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editor, setEditor] = useState<Editor>(null);
  const [deleting, setDeleting] = useState<AccessRole | null>(null);
  const [resetting, setResetting] = useState<AccessRole | null>(null);
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState<{ id: string; top: number; right: number } | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const [r, c] = await Promise.all([accessApi.listRoles(), accessApi.catalog()]);
      setRoles(r.data?.roles ?? []);
      setModules(c.data?.modules ?? []);
    } catch (err) {
      showError('Failed to load roles', getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, [showError]);

  useEffect(() => {
    void load();
  }, [load]);

  const total = useMemo(() => modules.reduce((n, m) => n + m.permissions.length, 0), [modules]);

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await accessApi.deleteRole(deleting.id);
      success('Role deleted', deleting.name);
      setDeleting(null);
      await load();
    } catch (err) {
      showError('Could not delete role', getErrorMessage(err));
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  };

  const confirmReset = async () => {
    if (!resetting) return;
    setBusy(true);
    try {
      await accessApi.resetRole(resetting.id);
      success('Role reset', `${resetting.name} is back to its default permissions`);
      setResetting(null);
      await load();
      await refresh();
    } catch (err) {
      showError('Could not reset role', getErrorMessage(err));
      setResetting(null);
    } finally {
      setBusy(false);
    }
  };

  const saved = async (message: string) => {
    setEditor(null);
    success(message);
    await load();
    await refresh(); // the person editing may hold this role
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">Roles &amp; permissions</h1>
          <p className="text-sm text-neutral-500 mt-1">Decide what each role can do, then assign roles to your team.</p>
        </div>
        {canManage && (
          <Button onClick={() => setEditor({ mode: 'create' })} leftIcon={<Plus className="h-4 w-4" />}>
            New role
          </Button>
        )}
      </div>

      {!canManage && (
        <p role="status" className="flex items-center gap-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 px-4 py-3 text-sm text-neutral-600 dark:text-neutral-300">
          <Lock className="h-4 w-4 flex-shrink-0" /> You can view roles but not change them.
        </p>
      )}

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6"><TableSkeleton rows={5} columns={4} /></div>
          ) : roles.length === 0 ? (
            <div className="p-12 text-center text-sm text-neutral-500">No roles yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-neutral-200 dark:border-neutral-700">
                    <th className={TH}>Role</th>
                    <th className={`${TH} hidden md:table-cell`}>Access</th>
                    <th className={TH}>Users</th>
                    <th className={`${TH} text-right`}>Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-700">
                  {roles.map((r) => (
                    <tr key={r.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/50">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-xl bg-primary-50 dark:bg-primary-500/10 flex items-center justify-center flex-shrink-0">
                            <Shield className="h-4 w-4 text-primary-600" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-neutral-900 dark:text-white flex items-center gap-2">
                              {r.name}
                              {r.isSystem && <Badge size="sm">Built-in</Badge>}
                              {r.customized && <Badge variant="info" size="sm">Customised</Badge>}
                            </p>
                            {r.description && <p className="text-xs text-neutral-500 truncate max-w-xs">{r.description}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-neutral-600 dark:text-neutral-300 hidden md:table-cell">
                        {r.permissions.length === 0 ? 'Point of sale only' : `${r.permissions.length} of ${total} permissions`}
                      </td>
                      <td className="px-6 py-4 text-sm text-neutral-600 dark:text-neutral-300">{r.userCount}</td>
                      <td className="px-6 py-4 text-right">
                        <button
                          type="button"
                          aria-label={`Actions for ${r.name}`}
                          aria-expanded={menu?.id === r.id}
                          className="p-2 rounded-lg text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                          onClick={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            setMenu(menu?.id === r.id ? null : { id: r.id, top: rect.bottom + 4, right: window.innerWidth - rect.right });
                          }}
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                        {menu?.id === r.id && (
                          <>
                            <div className="fixed inset-0 z-[998]" onClick={() => setMenu(null)} aria-hidden="true" />
                            <div className="fixed w-48 z-[999] bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200 dark:border-neutral-700 shadow-xl py-1 text-left" style={{ top: menu.top, right: menu.right }}>
                              <MenuItem icon={<Eye className="h-4 w-4" />} onClick={() => { setMenu(null); setEditor({ mode: 'view', role: r }); }}>View permissions</MenuItem>
                              {canManage && r.editable && <MenuItem icon={<Pencil className="h-4 w-4" />} onClick={() => { setMenu(null); setEditor({ mode: 'edit', role: r }); }}>{r.isSystem ? 'Edit permissions' : 'Edit role'}</MenuItem>}
                              {canManage && r.isSystem && r.customized && <MenuItem icon={<RotateCcw className="h-4 w-4" />} onClick={() => { setMenu(null); setResetting(r); }}>Reset to defaults</MenuItem>}
                              {canManage && <MenuItem icon={<Copy className="h-4 w-4" />} onClick={() => { setMenu(null); setEditor({ mode: 'create', cloneOf: r }); }}>Duplicate</MenuItem>}
                              {canManage && !r.isSystem && <MenuItem danger icon={<Trash2 className="h-4 w-4" />} onClick={() => { setMenu(null); setDeleting(r); }}>Delete role</MenuItem>}
                            </div>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {editor && <RoleEditor editor={editor} modules={modules} can={can} onClose={() => setEditor(null)} onSaved={saved} />}

      <ConfirmDialog
        isOpen={!!resetting}
        title="Reset to defaults?"
        description={resetting ? `"${resetting.name}" will go back to the permissions it shipped with. Everyone who has this role is affected.` : undefined}
        confirmLabel="Reset"
        destructive
        isLoading={busy}
        onConfirm={confirmReset}
        onClose={() => setResetting(null)}
      />

      <ConfirmDialog
        isOpen={!!deleting}
        title="Delete role?"
        description={deleting ? `"${deleting.name}" will be removed. This only works when nobody has the role.` : undefined}
        confirmLabel="Delete role"
        destructive
        isLoading={busy}
        onConfirm={confirmDelete}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}

function MenuItem({ children, icon, onClick, danger }: { children: React.ReactNode; icon: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full px-4 py-2 text-left text-sm flex items-center gap-2 ${
        danger
          ? 'text-error-600 dark:text-error-400 hover:bg-error-50 dark:hover:bg-error-500/10'
          : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700'
      }`}
    >
      {icon}
      {children}
    </button>
  );
}

function RoleEditor({
  editor, modules, can, onClose, onSaved,
}: {
  editor: NonNullable<Editor>;
  modules: PermissionModule[];
  can: (p: string) => boolean;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}) {
  const { error: showError } = useToast();
  const source = editor.role ?? editor.cloneOf;
  const readOnly = editor.mode === 'view';
  const builtIn = editor.mode === 'edit' && !!editor.role?.isSystem;
  const [name, setName] = useState(editor.cloneOf ? `${editor.cloneOf.name} copy` : editor.role?.name ?? '');
  const [description, setDescription] = useState(source?.description ?? '');
  const [selected, setSelected] = useState<Set<string>>(new Set(source?.permissions ?? []));
  const [nameError, setNameError] = useState('');
  const [busy, setBusy] = useState(false);

  // Permissions that another selected permission already includes (e.g. "manage" includes "view").
  const implied = useMemo(() => {
    const s = new Set<string>();
    for (const m of modules) for (const p of m.permissions) if (selected.has(p.key)) p.implies.forEach((k) => s.add(k));
    return s;
  }, [modules, selected]);

  const toggle = (key: string, on: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) {
        next.add(key);
        for (const m of modules) for (const p of m.permissions) if (p.key === key) p.implies.forEach((k) => next.add(k));
      } else next.delete(key);
      return next;
    });
  };

  const submit = async () => {
    const trimmed = name.trim().replace(/\s+/g, ' ');
    if (trimmed.length < 2) { setNameError('Enter a role name (at least 2 characters)'); return; }
    setNameError('');
    setBusy(true);
    try {
      const permissions = [...selected];
      if (editor.mode === 'edit' && editor.role) {
        await accessApi.updateRole(editor.role.id, builtIn ? { permissions } : { name: trimmed, description: description.trim() || null, permissions });
        await onSaved('Role updated');
      } else {
        await accessApi.createRole({ name: trimmed, description: description.trim() || undefined, permissions });
        await onSaved('Role created');
      }
    } catch (err) {
      const message = getErrorMessage(err);
      if (/name|already exists|reserved/i.test(message)) setNameError(message);
      else showError('Could not save role', message);
    } finally {
      setBusy(false);
    }
  };

  const title = editor.mode === 'view' ? editor.role!.name : editor.mode === 'edit' ? 'Edit role' : editor.cloneOf ? 'Duplicate role' : 'New role';

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={title}
      description={
        readOnly && editor.role?.isSystem && !editor.role.editable
          ? 'This role always has full access. Duplicate it to make a restricted version.'
          : editor.mode === 'edit' && editor.role?.isSystem
            ? 'Built-in role: you can change its permissions, but not its name.'
            : undefined
      }
      size="lg"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>{readOnly ? 'Close' : 'Cancel'}</Button>
          {!readOnly && <Button onClick={submit} isLoading={busy}>{editor.mode === 'edit' ? 'Save changes' : 'Create role'}</Button>}
        </div>
      }
    >
      <div className="space-y-5">
        {!readOnly && (
          <>
            <Input label="Role name" value={name} onChange={(e) => setName(e.target.value)} error={nameError} maxLength={50} placeholder="e.g. Stock clerk" disabled={builtIn} />
            <Input label="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} disabled={builtIn} />
          </>
        )}
        {readOnly && editor.role?.description && <p className="text-sm text-neutral-500">{editor.role.description}</p>}

        <div className="space-y-4">
          <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300">Permissions</p>
          {!readOnly && <p className="text-xs text-neutral-500 -mt-3">You can only give permissions that you have yourself. Everyone can use the point of sale.</p>}
          {modules.map((m) => (
            <fieldset key={m.module} className="rounded-xl border border-neutral-200 dark:border-neutral-700 p-4">
              <legend className="px-2 text-xs font-semibold uppercase tracking-wider text-neutral-500">{m.module}</legend>
              <div className="space-y-3">
                {m.permissions.map((p) => {
                  const checked = selected.has(p.key) || implied.has(p.key);
                  const lacks = !readOnly && !can(p.key);
                  const locked = implied.has(p.key);
                  return (
                    <label key={p.key} className={`flex items-start gap-3 ${readOnly || lacks || locked ? 'opacity-70' : 'cursor-pointer'}`}>
                      <input
                        type="checkbox"
                        className="mt-1 h-4 w-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
                        checked={checked}
                        disabled={readOnly || lacks || locked}
                        onChange={(e) => toggle(p.key, e.target.checked)}
                      />
                      <span>
                        <span className="block text-sm font-medium text-neutral-900 dark:text-white">{p.label}</span>
                        <span className="block text-xs text-neutral-500">
                          {p.description}
                          {lacks && ' · You do not have this permission'}
                          {locked && !readOnly && ' · Included by another permission'}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </div>
      </div>
    </Modal>
  );
}
