import { MiddlewareContext, MiddlewareFunc } from '@/types/middleware.type';
import { NextRequest, NextResponse } from 'next/server';
export const loggerMiddleware: MiddlewareFunc = async (request: NextRequest) => {
    console.log('[LoggerMiddleware] Request:', request.method, request.url);

    return NextResponse.next();
};