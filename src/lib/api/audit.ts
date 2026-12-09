import { apiClient } from './index';
import { buildQuery, type PaginatedList } from './pagination';
import type { ApiResponse, AuditLogItem } from '@/types';

export const auditApi = {
  getRecent: (limit = 8, resourceType?: string): Promise<ApiResponse<PaginatedList<AuditLogItem>>> =>
    apiClient.get(`/api/v1/audit${buildQuery({ page: 1, limit, resourceType })}`),
};
