import { MiddlewareRouteConfig } from '@/types/middleware.type';
import { tenantMiddleware } from './tenantMiddleware';
import { sampleMiddleware } from './sampleMiddleware';

export const middlewareRouteConfig: MiddlewareRouteConfig = {
    common: [tenantMiddleware],
    routes: [
        {
            path: '/',
            middleware: [],
            children: [
                {
                    path: 'stores',
                    middleware: [sampleMiddleware],
                },
            ],
        },
    ],
    fallback: null,
}