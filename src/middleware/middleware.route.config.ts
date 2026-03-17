import { MiddlewareRouteConfig } from '@/types/middleware.type';
import { tenantMiddleware } from './tenantMiddleware';
import { identityMiddleware, loggerMiddleware } from './loggerMiddleware';

export const middlewareRouteConfig: MiddlewareRouteConfig = {
    common: [tenantMiddleware],
    routes: [
        {
            path: '/',
            middleware: [],
            children: [
                {
                    path: 'stores',
                    middleware: [identityMiddleware('storeList')],
                    children:[
                        {
                            path:":id",
                            middleware: [identityMiddleware('storeItem')],
                            exact: true,
                            children:[
                                {
                                    path: 'inventory',
                                    middleware: [loggerMiddleware],
                                    exact: true,
                                }
                            ]
                        }
                    ]
                },
            ],
        },
    ],
    fallback: null,
}