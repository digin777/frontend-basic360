import { NextRequest, NextResponse } from 'next/server';
import type { MiddlewareContext } from '@/types/middleware.type';

const PUBLIC_PATHS = ['/login', '/signup', '/forgot-password', '/invite'];

export const authMiddleware = async (
  request: NextRequest,
  context?: MiddlewareContext
) => {
  const { pathname } = request.nextUrl;
  const tenantSlug = context?.responseHeaders?.get('x-tenant-slug');

  if (!tenantSlug) return null;

  const isPublicPath = PUBLIC_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );
  if (isPublicPath) return null;

  const sessionToken =
    request.cookies.get('authjs.session-token')?.value ||
    request.cookies.get('__Secure-authjs.session-token')?.value;

  if (!sessionToken) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('callbackUrl', pathname);
    return NextResponse.redirect(url);
  }

  return null;
};
