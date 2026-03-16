'use client';

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react';
import { getTenantSlug, getTenantUrl, getMarketingUrl } from '@/lib/tenant';

interface TenantContextValue {
  tenantSlug: string | null;
  isTenantApp: boolean;
  isLoading: boolean;
  getTenantUrl: (slug: string, path?: string) => string;
  getMarketingUrl: (path?: string) => string;
}

const TenantContext = createContext<TenantContextValue | undefined>(undefined);

export const useTenant = () => {
  const context = useContext(TenantContext);
  if (!context) {
    throw new Error('useTenant must be used within a TenantProvider');
  }
  return context;
};

interface TenantProviderProps {
  children: ReactNode;
}

export const TenantProvider = ({ children }: TenantProviderProps) => {
  const [tenantSlug, setTenantSlug] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const slug = getTenantSlug();
    setTenantSlug(slug);
    setIsLoading(false);
  }, []);

  const isTenantApp = tenantSlug !== null;

  const handleGetTenantUrl = useCallback(
    (slug: string, path?: string) => getTenantUrl(slug, path),
    [],
  );

  const handleGetMarketingUrl = useCallback(
    (path?: string) => getMarketingUrl(path),
    [],
  );

  return (
    <TenantContext.Provider
      value={{
        tenantSlug,
        isTenantApp,
        isLoading,
        getTenantUrl: handleGetTenantUrl,
        getMarketingUrl: handleGetMarketingUrl,
      }}
    >
      {children}
    </TenantContext.Provider>
  );
};
