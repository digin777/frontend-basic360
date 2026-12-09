import type { ApiResponse, ApiError } from '@/types';
import { getTenantSlug } from '@/lib/tenant';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL!;

type RequestMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface RequestOptions {
  method?: RequestMethod;
  body?: unknown;
  headers?: HeadersInit;
  credentials?: RequestCredentials;
  cache?: RequestCache;
  next?: NextFetchRequestConfig;
}

interface NextFetchRequestConfig {
  revalidate?: number | false;
  tags?: string[];
}

class ApiClient {
  private baseUrl: string;
  private defaultHeaders: HeadersInit;
  private token: string | null = null;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
    this.defaultHeaders = {
      'Content-Type': 'application/json',
    };
  }

  setAuthToken(token: string): void {
    this.token = token;
  }

  removeAuthToken(): void {
    this.token = null;
  }

  getAuthToken(): string | null {
    return this.token;
  }

  private buildHeaders(customHeaders?: HeadersInit): HeadersInit {
    const headers: Record<string, string> = {
      ...this.defaultHeaders as Record<string, string>,
      ...customHeaders as Record<string, string>,
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    const tenantSlug = getTenantSlug();
    if (tenantSlug) {
      headers['X-Tenant-Slug'] = tenantSlug;
    }

    return headers;
  }

  private async handleResponse<T>(response: Response): Promise<ApiResponse<T>> {
    const contentType = response.headers.get('content-type');

    if (!contentType || !contentType.includes('application/json')) {
      if (!response.ok) {
        throw {
          status: 'error',
          message: `HTTP error! status: ${response.status}`,
        } as ApiError;
      }
      return { status: 'success' } as ApiResponse<T>;
    }

    const data = await response.json();

    if (!response.ok) {
      // Someone's permissions probably changed under them: let the permission layer re-read them right away.
      if (response.status === 403 && typeof window !== 'undefined' && !response.url.includes('/access/me')) window.dispatchEvent(new Event('permissions:stale'));
      throw {
        status: data.status || 'error',
        message: data.message || `HTTP error! status: ${response.status}`,
        errors: data.errors,
      } as ApiError;
    }

    return data as ApiResponse<T>;
  }

  /**
   * POST a multipart form (file upload). Same auth and tenant headers as every other call, but no JSON content type:
   * the browser must add its own `multipart/form-data; boundary=...`.
   */
  async upload<T>(endpoint: string, formData: FormData): Promise<ApiResponse<T>> {
    const headers = this.buildHeaders() as Record<string, string>;
    delete headers['Content-Type'];
    try {
      const response = await fetch(`${this.baseUrl}${endpoint}`, { method: 'POST', headers, body: formData, credentials: 'include' });
      return await this.handleResponse<T>(response);
    } catch (error) {
      if ((error as ApiError).status) throw error;
      throw { status: 'error', message: error instanceof Error ? error.message : 'Network error occurred' } as ApiError;
    }
  }

  async request<T>(endpoint: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    const {
      method = 'GET',
      body,
      headers,
      credentials = 'include',
      cache,
      next,
    } = options;

    const url = `${this.baseUrl}${endpoint}`;

    const fetchOptions: RequestInit & { next?: NextFetchRequestConfig } = {
      method,
      headers: this.buildHeaders(headers),
      credentials,
    };

    if (cache) {
      fetchOptions.cache = cache;
    }

    if (next) {
      fetchOptions.next = next;
    }

    if (body && method !== 'GET') {
      fetchOptions.body = JSON.stringify(body);
    }

    try {
      const response = await fetch(url, fetchOptions);
      return this.handleResponse<T>(response);
    } catch (error) {
      if ((error as ApiError).status) {
        throw error;
      }

      throw {
        status: 'error',
        message: error instanceof Error ? error.message : 'Network error occurred',
      } as ApiError;
    }
  }

  async get<T>(endpoint: string, options?: Omit<RequestOptions, 'method' | 'body'>): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { ...options, method: 'GET' });
  }

  async post<T>(endpoint: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { ...options, method: 'POST', body });
  }

  async put<T>(endpoint: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { ...options, method: 'PUT', body });
  }

  async patch<T>(endpoint: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { ...options, method: 'PATCH', body });
  }

  async delete<T>(endpoint: string, options?: Omit<RequestOptions, 'method'>): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { ...options, method: 'DELETE' });
  }
}

export const apiClient = new ApiClient(API_BASE_URL);

export { ApiClient };

export const isApiError = (error: unknown): error is ApiError => {
  return (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    'message' in error
  );
};

export const getErrorMessage = (error: unknown): string => {
  if (isApiError(error)) {
    return error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'An unexpected error occurred';
};
