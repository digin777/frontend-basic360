import { MiddlewareRouteConfig } from '@/types/middleware.type';
import { tenantMiddleware } from './tenantMiddleware';
import { loggerMiddleware } from './loggerMiddleware';

export const middlewareRouteConfig: MiddlewareRouteConfig = {
    common: [tenantMiddleware],
    routes: [
        {
            path: '/',
            middleware: [],
            children: [
                {
                    path: 'stores',
                    middleware: [loggerMiddleware],
                },
            ],
        },
    ],
    fallback: null,
}