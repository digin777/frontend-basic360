import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const ROOT_DOMAIN = process.env.NEXT_PUBLIC_ROOT_DOMAIN || 'localhost:3001';
const ROOT_HOSTNAME = ROOT_DOMAIN.split(':')[0];

const MARKETING_ONLY_PATHS = ['/signup'];

const extractTenantSlug = (host: string): string | null => {
  const hostnameWithoutPort = host.split(':')[0];

  if (hostnameWithoutPort === ROOT_HOSTNAME || hostnameWithoutPort === 'www.' + ROOT_HOSTNAME) {
    return null;
  }

  const suffix = `.${ROOT_HOSTNAME}`;
  if (!hostnameWithoutPort.endsWith(suffix)) return null;

  const slug = hostnameWithoutPort.slice(0, -suffix.length);
  if (!slug || slug.includes('.')) return null;

  return slug;
};

const addSecurityHeaders = (response: NextResponse): void => {
  response.headers.set('X-DNS-Prefetch-Control', 'on');
  response.headers.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-XSS-Protection', '1; mode=block');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
};

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  if (pathname.startsWith('/t/') || pathname === '/t') {
    const url = request.nextUrl.clone();
    url.pathname = '/';
    return NextResponse.redirect(url);
  }

  const host = request.headers.get('host') || '';
  const tenantSlug = extractTenantSlug(host);

  if (tenantSlug && (pathname === '/' || MARKETING_ONLY_PATHS.includes(pathname))) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    const response = NextResponse.redirect(url);
    addSecurityHeaders(response);
    return response;
  }

  if (tenantSlug) {
    const url = request.nextUrl.clone();
    url.pathname = `/t${pathname}`;
    const response = NextResponse.rewrite(url);
    response.headers.set('x-tenant-slug', tenantSlug);
    addSecurityHeaders(response);
    return response;
  }

  const response = NextResponse.next();
  addSecurityHeaders(response);
  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\..*|api).*)',
  ],
};
