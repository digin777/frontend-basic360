import { NextRequest, NextResponse } from "next/server";
import { MiddlewareContext } from "@/types/middleware.type";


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

const addSecurityHeaders = (context: MiddlewareContext): void => {
    context.responseHeaders?.set('X-DNS-Prefetch-Control', 'on');
    context.responseHeaders?.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
    context.responseHeaders?.set('X-Content-Type-Options', 'nosniff');
    context.responseHeaders?.set('X-Frame-Options', 'DENY');
    context.responseHeaders?.set('X-XSS-Protection', '1; mode=block');
    context.responseHeaders?.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    context.responseHeaders?.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
};


export const tenantMiddleware = async (request: NextRequest,context?: MiddlewareContext) => {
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
        addSecurityHeaders(context!);
        return response;
    }

    if (tenantSlug) {
        const url = request.nextUrl.clone();
        url.pathname = `/t${pathname}`;
        context!.rewrite = url;
        context!.responseHeaders?.set('x-tenant-slug', tenantSlug);
        addSecurityHeaders(context!);
        return NextResponse.next();
    }

    const response = NextResponse.next();
    addSecurityHeaders(context!);
    return response;
}