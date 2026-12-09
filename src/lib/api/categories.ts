import { apiClient } from './index';
import { buildQuery, type PaginatedList } from './pagination';
import type {
  ApiResponse,
  CategoryListItem,
  CategoryTreeNode,
  Category,
  CreateCategoryData,
  UpdateCategoryData,
} from '@/types';

export interface CategoryQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  parentCategoryId?: string;
  rootOnly?: boolean;
  isActive?: boolean;
  visibleOnPos?: boolean;
}

export const categoryApi = {
  getAll: (params?: CategoryQueryParams): Promise<ApiResponse<PaginatedList<CategoryListItem>>> =>
    apiClient.get(`/api/v1/categories${buildQuery({ ...params })}`),

  /** Whole hierarchy in one call (used by pickers and the category manager). */
  getTree: (onlyActive = false): Promise<ApiResponse<{ categories: CategoryTreeNode[] }>> =>
    apiClient.get(`/api/v1/categories/tree${onlyActive ? '?isActive=true' : ''}`),

  getById: (id: string): Promise<ApiResponse<{ category: Category }>> =>
    apiClient.get(`/api/v1/categories/${id}`),

  create: (data: CreateCategoryData): Promise<ApiResponse<{ category: Category }>> =>
    apiClient.post('/api/v1/categories', data),

  update: (id: string, data: UpdateCategoryData): Promise<ApiResponse<{ category: Category }>> =>
    apiClient.put(`/api/v1/categories/${id}`, data),

  delete: (id: string): Promise<ApiResponse<void>> => apiClient.delete(`/api/v1/categories/${id}`),
};

/** Flattens a tree into an indented option list, e.g. "Food › Beverages". */
export const flattenCategoryTree = (
  nodes: CategoryTreeNode[],
  skipId?: string,
  depth = 0,
): Array<{ id: string; label: string; level: number; isActive: boolean }> =>
  nodes.flatMap((n) =>
    n.id === skipId
      ? [] // skip the node and its whole subtree (prevents choosing a descendant as parent)
      : [
          { id: n.id, label: `${'  '.repeat(depth)}${depth ? '↳ ' : ''}${n.name}`, level: n.level, isActive: n.isActive },
          ...flattenCategoryTree(n.children, skipId, depth + 1),
        ],
  );
