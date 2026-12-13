'use client';

import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Search, Users as UsersIcon } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { Pagination } from '@/components/ui/Pagination';
import { TableSkeleton } from '@/components/ui/Loading';
import { useToast } from '@/components/ui/Toast';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useCan } from '@/context/PermissionsContext';
import { useAuth } from '@/context/AuthContext';
import { accessApi, type AccessUser } from '@/lib/api/access';
import { getErrorMessage } from '@/lib/api/index';
import { formatRelativeTime } from '@/lib/utils';
import type { PaginationMeta } from '@/lib/api/pagination';

const PAGE_SIZE = 20;
const TH = 'px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500';

/** The people who work at this store. Read-only here; adding people and changing their stores stays on the Users page. */
export default function StoreStaffPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: storeId } = use(params);
  const { error: showError } = useToast();
  const { user: me } = useAuth();
  const canManage = useCan('users.manage');

  const [staff, setStaff] = useState<AccessUser[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>();
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debounced = useDebouncedValue(search.trim(), 300);
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => setPage(1), [debounced, status]);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await accessApi.listStoreStaff(storeId, { page, limit: PAGE_SIZE, search: debounced || undefined, status: status || undefined });
      setStaff(res.data?.data ?? []);
      setPagination(res.data?.pagination);
    } catch (err) {
      showError('Failed to load staff', getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId, page, debounced, status]);

  useEffect(() => {
    void load();
  }, [load]);

  const total = pagination?.total ?? staff.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">Staff</h1>
          <p className="mt-1 text-sm text-neutral-500">
            People who work at this store{!isLoading && ` · ${total}`}. Owners and all-store staff can work at every store.
          </p>
        </div>
        {canManage && (
          <Link href="/users" className="text-sm font-medium text-primary-600 hover:underline dark:text-primary-400">
            Manage users &amp; store access →
          </Link>
        )}
      </div>

      <Card>
        <CardContent>
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="flex-1">
              <Input aria-label="Search staff" placeholder="Search by name, email or username" value={search} onChange={(e) => setSearch(e.target.value)} leftIcon={<Search className="h-4 w-4" />} />
            </div>
            <div className="sm:w-44">
              <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">All staff</option>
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
          ) : staff.length === 0 ? (
            <div className="p-12 text-center">
              <UsersIcon className="mx-auto mb-3 h-8 w-8 text-neutral-300" aria-hidden="true" />
              <p className="text-sm text-neutral-500">{debounced || status ? 'No staff match your filters.' : 'Nobody is assigned to this store yet.'}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-neutral-200 dark:border-neutral-700">
                    <th className={TH}>Person</th>
                    <th className={TH}>Roles</th>
                    <th className={`${TH} hidden md:table-cell`}>Works at</th>
                    <th className={`${TH} hidden lg:table-cell`}>Last sign in</th>
                    <th className={TH}>Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-700">
                  {staff.map((u) => {
                    const name = `${u.firstName} ${u.lastName}`.trim() || u.username;
                    const everywhere = u.isTenantOwner || u.storeAccess?.scope !== 'assigned';
                    return (
                      <tr key={u.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/50">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <Avatar name={name} size="sm" />
                            <div className="min-w-0">
                              <p className="truncate font-medium text-neutral-900 dark:text-white">
                                {name}
                                {u.id === me?.id && <span className="ml-2 text-xs text-neutral-400">(you)</span>}
                              </p>
                              <p className="truncate text-xs text-neutral-500">{u.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-wrap gap-1">
                            {u.isTenantOwner && <Badge variant="primary" size="sm">Owner</Badge>}
                            {u.roles.map((r) => <Badge key={r.id} size="sm">{r.name}</Badge>)}
                            {!u.isTenantOwner && u.roles.length === 0 && <span className="text-xs text-neutral-400">POS only</span>}
                          </div>
                        </td>
                        <td className="hidden px-6 py-4 md:table-cell">
                          <Badge variant={everywhere ? 'default' : 'primary'} size="sm">{everywhere ? 'All stores' : 'This store'}</Badge>
                        </td>
                        <td className="hidden px-6 py-4 text-sm text-neutral-500 lg:table-cell">{u.lastLoginAt ? formatRelativeTime(u.lastLoginAt) : 'Never'}</td>
                        <td className="px-6 py-4"><Badge variant={u.isActive ? 'success' : 'default'} size="sm">{u.isActive ? 'Active' : 'Deactivated'}</Badge></td>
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
    </div>
  );
}
