'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useCan, usePermissions } from '@/context/PermissionsContext';
import { useToast } from '@/components/ui/Toast';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Pagination } from '@/components/ui/Pagination';
import { TableSkeleton } from '@/components/ui/Loading';
import { accessApi, type AccessRole, type AccessUser, type StoreAccess } from '@/lib/api/access';
import { storeApi } from '@/lib/api/stores';
import { StoreAccessPicker, describeStoreAccess, type StoreOption } from '@/components/access/StoreAccessPicker';
import type { PaginationMeta } from '@/lib/api/pagination';
import { getErrorMessage } from '@/lib/api/index';
import { formatRelativeTime } from '@/lib/utils';
import { Search, UserPlus, MoreVertical, Pencil, Shield, KeyRound, UserX, UserCheck, Lock, Store as StoreIcon, Clock } from 'lucide-react';

const TH = 'px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500';
const PAGE_SIZE = 20;

type Dialog =
  | { kind: 'create' }
  | { kind: 'edit' | 'roles' | 'stores' | 'password' | 'status'; user: AccessUser }
  | null;

export default function UsersPage() {
  const { user: me } = useAuth();
  const { success, error: showError } = useToast();
  const { refresh, moduleEnabled } = usePermissions();
  const showShiftRules = moduleEnabled('shifts');
  const canManage = useCan('users.manage');
  const canViewRoles = useCan('roles.view') || canManage;

  const [users, setUsers] = useState<AccessUser[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>();
  const [roles, setRoles] = useState<AccessRole[]>([]);
  // The stores this admin can hand out (the API already limits the list to the stores they can reach).
  const [stores, setStores] = useState<StoreOption[]>([]);
  const storeNames = useMemo(() => new Map(stores.map((s) => [s.id, s.name])), [stores]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [menu, setMenu] = useState<{ id: string; top: number; right: number } | null>(null);

  useEffect(() => {
    const t = setTimeout(() => { setDebounced(search.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await accessApi.listUsers({ page, limit: PAGE_SIZE, search: debounced || undefined, status: status || undefined });
      setUsers(res.data?.data ?? []);
      setPagination(res.data?.pagination);
    } catch (err) {
      showError('Failed to load users', getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, [page, debounced, status, showError]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!canViewRoles) return;
    accessApi.listRoles().then((r) => setRoles(r.data?.roles ?? [])).catch(() => setRoles([]));
  }, [canViewRoles]);

  useEffect(() => {
    if (!canManage) return;
    storeApi.getAll({ limit: 100 }).then((r) => setStores((r.data?.data ?? []).map((s) => ({ id: s.id, name: s.name, storeCode: s.storeCode })))).catch(() => setStores([]));
  }, [canManage]);

  // Let one person clock in whenever they like (or put them back under the stores' shift rules). Takes effect at once.
  const toggleShiftExempt = async (u: AccessUser) => {
    const next = !u.shiftExempt;
    try {
      await accessApi.setShiftExempt(u.id, next);
      success(next ? 'Can clock in at any time' : 'Follows shift rules', fullName(u));
      await load();
    } catch (err) {
      showError('Could not update', getErrorMessage(err));
    }
  };

  const done = async (message: string, affectsMe = false) => {
    setDialog(null);
    success(message);
    await load();
    if (affectsMe) await refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">Users</h1>
          <p className="text-sm text-neutral-500 mt-1">Add people to your company and choose what each of them can do.</p>
        </div>
        {canManage && (
          <Button onClick={() => setDialog({ kind: 'create' })} leftIcon={<UserPlus className="h-4 w-4" />}>
            Add user
          </Button>
        )}
      </div>

      {!canManage && (
        <p role="status" className="flex items-center gap-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 px-4 py-3 text-sm text-neutral-600 dark:text-neutral-300">
          <Lock className="h-4 w-4 flex-shrink-0" /> You can view users but not change them.
        </p>
      )}

      <Card>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <Input aria-label="Search users" placeholder="Search by name, email or username" value={search} onChange={(e) => setSearch(e.target.value)} leftIcon={<Search className="h-4 w-4" />} />
            </div>
            <div className="sm:w-44">
              <Select aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
                <option value="">All users</option>
                <option value="active">Active</option>
                <option value="inactive">Deactivated</option>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6"><TableSkeleton rows={5} columns={4} /></div>
          ) : users.length === 0 ? (
            <div className="p-12 text-center text-sm text-neutral-500">{debounced || status ? 'No users match your filters.' : 'No users yet.'}</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-neutral-200 dark:border-neutral-700">
                    <th className={TH}>User</th>
                    <th className={TH}>Roles</th>
                    <th className={`${TH} hidden md:table-cell`}>Stores</th>
                    <th className={`${TH} hidden lg:table-cell`}>Last sign in</th>
                    <th className={TH}>Status</th>
                    {canManage && <th className={`${TH} text-right`}>Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-700">
                  {users.map((u) => {
                    const name = `${u.firstName} ${u.lastName}`.trim() || u.username;
                    const self = u.id === me?.id;
                    return (
                      <tr key={u.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/50">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <Avatar name={name} size="sm" />
                            <div className="min-w-0">
                              <p className="font-medium text-neutral-900 dark:text-white truncate">{name}{self && <span className="ml-2 text-xs text-neutral-400">(you)</span>}</p>
                              <p className="text-xs text-neutral-500 truncate">{u.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-wrap gap-1">
                            {u.isTenantOwner && <Badge variant="primary" size="sm">Owner</Badge>}
                            {u.roles.map((r) => <Badge key={r.id} size="sm">{r.name}</Badge>)}
                            {!u.isTenantOwner && u.roles.length === 0 && <span className="text-xs text-neutral-400">POS only</span>}
                            {showShiftRules && u.shiftExempt && !u.isTenantOwner && <Badge variant="info" size="sm">Any-time clock-in</Badge>}
                          </div>
                        </td>
                        <td className="px-6 py-4 hidden md:table-cell">
                          {(() => {
                            const d = describeStoreAccess(u.storeAccess, u.isTenantOwner, storeNames);
                            return <Badge variant={d.tone === 'none' ? 'warning' : d.tone === 'all' ? 'default' : 'primary'} size="sm">{d.text}</Badge>;
                          })()}
                        </td>
                        <td className="px-6 py-4 text-sm text-neutral-500 hidden lg:table-cell">{u.lastLoginAt ? formatRelativeTime(u.lastLoginAt) : 'Never'}</td>
                        <td className="px-6 py-4"><Badge variant={u.isActive ? 'success' : 'default'} size="sm">{u.isActive ? 'Active' : 'Deactivated'}</Badge></td>
                        {canManage && (
                          <td className="px-6 py-4 text-right">
                            {!self && !u.isTenantOwner && (
                              <>
                                <button
                                  type="button"
                                  aria-label={`Actions for ${name}`}
                                  aria-expanded={menu?.id === u.id}
                                  className="p-2 rounded-lg text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                                  onClick={(e) => {
                                    const rect = e.currentTarget.getBoundingClientRect();
                                    setMenu(menu?.id === u.id ? null : { id: u.id, top: rect.bottom + 4, right: window.innerWidth - rect.right });
                                  }}
                                >
                                  <MoreVertical className="h-4 w-4" />
                                </button>
                                {menu?.id === u.id && (
                                  <>
                                    <div className="fixed inset-0 z-[998]" onClick={() => setMenu(null)} aria-hidden="true" />
                                    <div className="fixed w-52 z-[999] bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200 dark:border-neutral-700 shadow-xl py-1 text-left" style={{ top: menu.top, right: menu.right }}>
                                      <Item icon={<Pencil className="h-4 w-4" />} onClick={() => { setMenu(null); setDialog({ kind: 'edit', user: u }); }}>Edit details</Item>
                                      <Item icon={<Shield className="h-4 w-4" />} onClick={() => { setMenu(null); setDialog({ kind: 'roles', user: u }); }}>Change roles</Item>
                                      <Item icon={<StoreIcon className="h-4 w-4" />} onClick={() => { setMenu(null); setDialog({ kind: 'stores', user: u }); }}>Store access</Item>
                                      {showShiftRules && !u.isTenantOwner && !self && (
                                        <Item icon={<Clock className="h-4 w-4" />} onClick={() => { setMenu(null); void toggleShiftExempt(u); }}>
                                          {u.shiftExempt ? 'Follow shift rules' : 'Skip shift rules'}
                                        </Item>
                                      )}
                                      <Item icon={<KeyRound className="h-4 w-4" />} onClick={() => { setMenu(null); setDialog({ kind: 'password', user: u }); }}>Reset password</Item>
                                      <Item danger={u.isActive} icon={u.isActive ? <UserX className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />} onClick={() => { setMenu(null); setDialog({ kind: 'status', user: u }); }}>
                                        {u.isActive ? 'Deactivate' : 'Reactivate'}
                                      </Item>
                                    </div>
                                  </>
                                )}
                              </>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <Pagination pagination={pagination} onPageChange={setPage} />
        </CardContent>
      </Card>

      {dialog?.kind === 'create' && <CreateUser roles={roles} stores={stores} onClose={() => setDialog(null)} onDone={(message) => done(message ?? 'User created')} />}
      {dialog?.kind === 'edit' && <EditUser user={dialog.user} onClose={() => setDialog(null)} onDone={() => done('User updated')} />}
      {dialog?.kind === 'roles' && <ChangeRoles user={dialog.user} roles={roles} onClose={() => setDialog(null)} onDone={() => done('Roles updated')} />}
      {dialog?.kind === 'stores' && <EditStores user={dialog.user} stores={stores} onClose={() => setDialog(null)} onDone={() => done('Store access updated')} />}
      {dialog?.kind === 'password' && <ResetPassword user={dialog.user} onClose={() => setDialog(null)} onDone={() => done('Password reset')} />}
      {dialog?.kind === 'status' && (
        <StatusConfirm user={dialog.user} onClose={() => setDialog(null)} onDone={(m) => done(m)} />
      )}
    </div>
  );
}

function Item({ children, icon, onClick, danger }: { children: React.ReactNode; icon: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full px-4 py-2 text-left text-sm flex items-center gap-2 ${
        danger ? 'text-error-600 dark:text-error-400 hover:bg-error-50 dark:hover:bg-error-500/10' : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700'
      }`}
    >
      {icon}
      {children}
    </button>
  );
}

const fullName = (u: AccessUser) => `${u.firstName} ${u.lastName}`.trim() || u.email;

function RolePicker({ roles, value, onChange }: { roles: AccessRole[]; value: string[]; onChange: (v: string[]) => void }) {
  const { can } = usePermissions();
  if (roles.length === 0) return <p className="text-sm text-neutral-500">No roles available.</p>;
  return (
    <div className="space-y-2 max-h-56 overflow-y-auto rounded-xl border border-neutral-200 dark:border-neutral-700 p-3">
      {roles.map((r) => {
        const lacks = !r.permissions.every((k) => can(k));
        return (
          <label key={r.id} className={`flex items-start gap-3 ${lacks ? 'opacity-60' : 'cursor-pointer'}`}>
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
              checked={value.includes(r.id)}
              disabled={lacks && !value.includes(r.id)}
              onChange={(e) => onChange(e.target.checked ? [...value, r.id] : value.filter((id) => id !== r.id))}
            />
            <span>
              <span className="block text-sm font-medium text-neutral-900 dark:text-white">{r.name}</span>
              <span className="block text-xs text-neutral-500">
                {r.permissions.length === 0 ? 'Point of sale only' : `${r.permissions.length} permissions`}
                {lacks && ' · gives access you do not have'}
              </span>
            </span>
          </label>
        );
      })}
    </div>
  );
}

const PASSWORD_HINT = '8–72 characters with at least one letter and one number';
const validPassword = (p: string) => p.length >= 8 && p.length <= 72 && /[A-Za-z]/.test(p) && /\d/.test(p);

function FormModal({ title, onClose, onSubmit, busy, submitLabel, children, size = 'md' }: {
  title: string; onClose: () => void; onSubmit: () => void; busy: boolean; submitLabel: string; children: React.ReactNode; size?: 'sm' | 'md';
}) {
  return (
    <Modal
      isOpen
      onClose={onClose}
      title={title}
      size={size}
      footer={<div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={onSubmit} isLoading={busy}>{submitLabel}</Button></div>}
    >
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); onSubmit(); }}>{children}</form>
    </Modal>
  );
}

function CreateUser({ roles, stores, onClose, onDone }: { roles: AccessRole[]; stores: StoreOption[]; onClose: () => void; onDone: (message?: string) => Promise<void> }) {
  const { error: showError } = useToast();
  const [f, setF] = useState({ firstName: '', lastName: '', email: '', password: '' });
  // Invite = email them a way to choose their own password, instead of an admin-chosen temporary one.
  const [invite, setInvite] = useState(false);
  const [roleIds, setRoleIds] = useState<string[]>([]);
  const { storeAccess: mine } = usePermissions();
  // People who work in specific stores can only hand out those; everyone else starts from "All stores" (as before store access existed).
  const [access, setAccess] = useState<StoreAccess>(mine.scope === 'all' ? { scope: 'all', storeIds: [] } : { scope: 'assigned', storeIds: [] });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const e: Record<string, string> = {};
    if (!f.firstName.trim()) e.firstName = 'Enter a first name';
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) e.email = 'Enter a valid email address';
    if (!invite && !validPassword(f.password)) e.password = PASSWORD_HINT;
    if (access.scope === 'assigned' && access.storeIds.length === 0) e.stores = 'Tick at least one store, or choose All stores.';
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const res = await accessApi.createUser({
        firstName: f.firstName.trim(), lastName: f.lastName.trim(), email: f.email.trim(), roleIds,
        storeScope: access.scope, ...(access.scope === 'assigned' ? { storeIds: access.storeIds } : {}),
        ...(invite ? { sendInvite: true } : { password: f.password }),
      });
      if (invite && res.data?.invitation && !res.data.invitation.sent) {
        showError('Invitation email not sent', 'The user was created, but email delivery is not set up or failed. Reset their password to give them access.');
        await onDone('User created');
      } else {
        await onDone(invite ? 'User created and invitation emailed' : undefined);
      }
    } catch (err) {
      const m = getErrorMessage(err);
      if (/email/i.test(m)) setErrors({ email: m });
      else showError('Could not create user', m);
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormModal title="Add user" onClose={onClose} onSubmit={submit} busy={busy} submitLabel="Create user">
      <div className="grid grid-cols-2 gap-3">
        <Input label="First name" value={f.firstName} error={errors.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} autoFocus />
        <Input label="Last name" value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} />
      </div>
      <Input label="Email" type="email" value={f.email} error={errors.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
      <label className="flex items-start gap-3 rounded-xl border border-neutral-200 dark:border-neutral-700 p-3 cursor-pointer">
        <input type="checkbox" checked={invite} onChange={(e) => setInvite(e.target.checked)} className="mt-0.5 h-4 w-4 rounded text-primary-600 focus:ring-primary-500" />
        <span className="text-sm">
          <span className="block font-medium text-neutral-900 dark:text-white">Email an invitation</span>
          <span className="block text-neutral-500">They choose their own password with a code sent to their email, so you never handle it.</span>
        </span>
      </label>
      {!invite && (
        <Input label="Temporary password" type="password" value={f.password} error={errors.password} helperText={PASSWORD_HINT} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="new-password" />
      )}
      <div>
        <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Roles</p>
        <RolePicker roles={roles} value={roleIds} onChange={setRoleIds} />
        <p className="mt-1 text-xs text-neutral-500">No role means point of sale access only.{!invite && ' Share the password with the person securely.'}</p>
      </div>
      <StoreAccessPicker value={access} onChange={setAccess} stores={stores} error={errors.stores} />
    </FormModal>
  );
}

function EditUser({ user, onClose, onDone }: { user: AccessUser; onClose: () => void; onDone: () => Promise<void> }) {
  const { error: showError } = useToast();
  const [firstName, setFirstName] = useState(user.firstName);
  const [lastName, setLastName] = useState(user.lastName);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!firstName.trim()) { setError('Enter a first name'); return; }
    setBusy(true);
    try {
      await accessApi.updateUser(user.id, { firstName: firstName.trim(), lastName: lastName.trim() });
      await onDone();
    } catch (err) {
      showError('Could not update user', getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <FormModal title={`Edit ${fullName(user)}`} onClose={onClose} onSubmit={submit} busy={busy} submitLabel="Save changes">
      <Input label="First name" value={firstName} error={error} onChange={(e) => setFirstName(e.target.value)} autoFocus />
      <Input label="Last name" value={lastName} onChange={(e) => setLastName(e.target.value)} />
      <Input label="Email" value={user.email} disabled helperText="Email cannot be changed" readOnly />
    </FormModal>
  );
}

function ChangeRoles({ user, roles, onClose, onDone }: { user: AccessUser; roles: AccessRole[]; onClose: () => void; onDone: () => Promise<void> }) {
  const { error: showError } = useToast();
  const [roleIds, setRoleIds] = useState(user.roles.map((r) => r.id));
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      await accessApi.setUserRoles(user.id, roleIds);
      await onDone();
    } catch (err) {
      showError('Could not change roles', getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <FormModal title={`Roles for ${fullName(user)}`} onClose={onClose} onSubmit={submit} busy={busy} submitLabel="Save roles">
      <RolePicker roles={roles} value={roleIds} onChange={setRoleIds} />
      <p className="text-xs text-neutral-500">Changes apply the next time the person opens a page or signs in.</p>
    </FormModal>
  );
}

function EditStores({ user, stores, onClose, onDone }: { user: AccessUser; stores: StoreOption[]; onClose: () => void; onDone: () => Promise<void> }) {
  const { error: showError } = useToast();
  const [access, setAccess] = useState<StoreAccess>(user.storeAccess ?? { scope: 'all', storeIds: [] });
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      await accessApi.setUserStores(user.id, { scope: access.scope, storeIds: access.scope === 'assigned' ? access.storeIds : [] });
      await onDone();
    } catch (err) {
      // e.g. "has an open shift or cash drawer in <store>. Close it first."
      showError('Could not change store access', getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <FormModal title={`Store access for ${fullName(user)}`} onClose={onClose} onSubmit={submit} busy={busy} submitLabel="Save access">
      <StoreAccessPicker value={access} onChange={setAccess} stores={stores} allowEmpty />
      <p className="text-xs text-neutral-500">Takes effect on the person&apos;s next request, with no need to sign in again. Someone in the middle of a shift keeps that store until the shift is closed.</p>
    </FormModal>
  );
}

function ResetPassword({ user, onClose, onDone }: { user: AccessUser; onClose: () => void; onDone: () => Promise<void> }) {
  const { error: showError } = useToast();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!validPassword(password)) { setError(PASSWORD_HINT); return; }
    setBusy(true);
    try {
      await accessApi.resetPassword(user.id, password);
      await onDone();
    } catch (err) {
      showError('Could not reset password', getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <FormModal title={`Reset password for ${fullName(user)}`} onClose={onClose} onSubmit={submit} busy={busy} submitLabel="Reset password" size="sm">
      <Input label="New password" type="password" value={password} error={error} helperText={PASSWORD_HINT} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" autoFocus />
    </FormModal>
  );
}

function StatusConfirm({ user, onClose, onDone }: { user: AccessUser; onClose: () => void; onDone: (message: string) => Promise<void> }) {
  const { error: showError } = useToast();
  const [busy, setBusy] = useState(false);
  const next = !user.isActive;
  const run = async () => {
    setBusy(true);
    try {
      await accessApi.updateUser(user.id, { isActive: next });
      await onDone(next ? 'User reactivated' : 'User deactivated');
    } catch (err) {
      showError(next ? 'Could not reactivate' : 'Could not deactivate', getErrorMessage(err));
      onClose();
    } finally {
      setBusy(false);
    }
  };
  return (
    <ConfirmDialog
      isOpen
      title={next ? 'Reactivate user?' : 'Deactivate user?'}
      description={next ? `${fullName(user)} will be able to sign in again.` : `${fullName(user)} will no longer be able to sign in. Their history is kept.`}
      confirmLabel={next ? 'Reactivate' : 'Deactivate'}
      destructive={!next}
      isLoading={busy}
      onConfirm={run}
      onClose={onClose}
    />
  );
}
