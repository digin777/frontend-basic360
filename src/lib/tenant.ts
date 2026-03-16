const ROOT_DOMAIN = process.env.NEXT_PUBLIC_ROOT_DOMAIN || 'localhost:3001';

const getRootHostname = (): string => ROOT_DOMAIN.split(':')[0];

const getRootPort = (): string => ROOT_DOMAIN.split(':')[1] || '';

export const getTenantSlug = (): string | null => {
  if (typeof window === 'undefined') return null;

  const hostname = window.location.hostname;
  const rootHostname = getRootHostname();

  if (hostname === rootHostname) return null;

  const slug = hostname.replace(`.${rootHostname}`, '');
  if (slug === hostname || slug === 'www') return null;

  return slug;
};

export const getTenantUrl = (slug: string, path = '/'): string => {
  const rootHostname = getRootHostname();
  const port = getRootPort();
  const portSuffix = port ? `:${port}` : '';

  return `//${slug}.${rootHostname}${portSuffix}${path}`;
};

export const getMarketingUrl = (path = '/'): string => {
  return `//${ROOT_DOMAIN}${path}`;
};

export const isTenantDomain = (): boolean => getTenantSlug() !== null;
