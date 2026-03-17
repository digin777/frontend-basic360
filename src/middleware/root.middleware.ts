import { NextRequest, NextResponse } from 'next/server';
import { MiddlewareFunc, MiddlewareContext, MiddlewareRouteConfig, MiddlewareRoute } from '@/types/middleware.type';

interface MatchedRoute {
    path: string;
    isMatch: boolean;
    Middlewares: MiddlewareFunc[];
}
function createContext(request: NextRequest): MiddlewareContext {
    return {
        pathname: request.nextUrl.pathname,
        params: Object.fromEntries(request.nextUrl.searchParams.entries()),
        meta: {},
        rewrite: undefined,
        responseHeaders: new Headers(),
    };
}

async function applyContextHeaders(
    response: NextResponse,
    context: MiddlewareContext
): Promise<NextResponse> {
    context.responseHeaders?.forEach((value, key) => {
        response.headers?.set(key, value);
    });
    return response;
}
function matchesRoute(
    pathName: string,
    pathRoute: MiddlewareRoute,
    pathStart: string = ''
): MatchedRoute | null {

    const { path, exact, children } = pathRoute;
    const fullPath = (pathStart ? pathStart + '/' : '') + path;
    const pathRouteArray = pathName.trim().split('/').map(item => item.trim()).filter(Boolean);
    const pathArray = fullPath.trim().split('/').map(item => item.trim()).filter(Boolean);
    const middlewareCollection: MiddlewareFunc[] = [];
    if (exact) {
        let isMatch = false;
        if (pathRouteArray.length === pathArray.length) {
            isMatch = pathRouteArray.every((item, index) => {
                const pathItem = pathArray[index];
                if (pathItem.startsWith(':')) {
                    return true;
                }
                return pathItem === item;
            });
        }
        return {
            path: path,
            isMatch: isMatch,
            Middlewares: [...pathRoute.middleware]
        };
    }else{
        middlewareCollection.push(...pathRoute.middleware);
    }
    if (children) {
        for (const child of children) {
            let newPath = fullPath +'/'+ child.path;
            const newFullPathArray = newPath.trim().split('/').map(item => item.trim()).filter(Boolean);
            let isMatch = false;
            if (newFullPathArray.length === pathRouteArray.length) {
                isMatch = pathRouteArray.every((item, index) => {
                    const pathRouteItem = newFullPathArray[index];
                    if (pathRouteItem.startsWith(':')) {
                        return true;
                    }
                    return pathRouteItem === item;
                });
                return {
                    path: newPath,
                    isMatch: isMatch,
                    Middlewares: [...pathRoute.middleware, ...child.middleware]
                };
            }
            const matchedRoute = matchesRoute(pathName, child, fullPath);
            if (matchedRoute){    
                matchedRoute.Middlewares=[...middlewareCollection, ...matchedRoute.Middlewares];
                return matchedRoute;
            } 
        }
    }
    return null;
}

async function runMiddlewareChain(
    middlewares: MiddlewareFunc[],
    request: NextRequest,
    context?: MiddlewareContext
): Promise<NextResponse | null> {
    for (const fn of middlewares) {
        const res = await fn(request, context);
        if (res && res.status !== NextResponse.next().status) {
            return res;
        }
        // allow short-circuit via a redirect or non-200 response
        if (res instanceof NextResponse && res.headers.get('x-middleware-next') === null) {
            const isNext =
                res.status === 200 &&
                res.headers.get('x-middleware-rewrite') === null &&
                !res.headers.get('location');
            if (!isNext) return res;
        }
    }
    return null;
}

export function createMiddlewareResolver(config: MiddlewareRouteConfig) {
    return async function resolveMiddleware(request: NextRequest): Promise<NextResponse> {
        const context = createContext(request);
        const { pathname } = context;
        const method = request.method;
        // ── 1. Run common middleware chain ──────────────────────────────────────
        if (config.common?.length) {
            const commonResult = await runMiddlewareChain(config.common, request, context);
            if (commonResult) return applyContextHeaders(commonResult, context);
        }

        // ── 2. Run matched route middleware chains ───────────────────────────────
        const routes = config.routes ?? [];

        for (const route of routes) {
            const middlewares: MiddlewareFunc[] = [];
            const matchedRoute = matchesRoute(pathname, route);
            if (!matchedRoute?.isMatch) continue;
            middlewares.push(...matchedRoute.Middlewares);
            // Method guard
            if (route.methods?.length) {
                if (!route.methods.includes(method)) continue;
            }

            // middlewares.push(...route.middleware);

            const routeResult = await runMiddlewareChain(middlewares, request, context);
            if (routeResult) return applyContextHeaders(routeResult, context);
        }

        // ── 3. Fallback ──────────────────────────────────────────────────────────
        if (config.fallback) {
            const fallbackResult = await config.fallback(request, context);
            if (fallbackResult) return applyContextHeaders(fallbackResult, context);
        }
        const response = context.rewrite ? NextResponse.rewrite(context.rewrite) : NextResponse.next();
        return applyContextHeaders(response, context);
    };
}