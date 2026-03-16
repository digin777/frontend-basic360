import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { createMiddlewareResolver } from './middleware/root.middleware';
import { middlewareRouteConfig } from './middleware/middleware.route.config';

const middlewareResolver = createMiddlewareResolver(middlewareRouteConfig);

export function middleware(request: NextRequest) {
 return middlewareResolver(request);
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\..*|api).*)',
  ],
};
