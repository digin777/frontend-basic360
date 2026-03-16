import { NextRequest, NextResponse } from 'next/server';

export interface MiddlewareRoute {
    path: string;         // e.g. '/dashboard', '/api/v1'
    exact?: boolean;      // default: false (startsWith)
    methods?: string[];   // e.g. ['GET', 'POST'] — omit to match all
    middleware: MiddlewareFunc[]; // middleware functions to run in sequence
    children?: MiddlewareRoute[]; // optional nested routes
    description?: string; // optional description for the route
}

export type MiddlewareFunc = (
    request: NextRequest,
    context?: MiddlewareContext
  ) => Promise<NextResponse | null | undefined> | NextResponse | null | undefined;
  
  export interface MiddlewareContext {
    pathname: string;
    params: Record<string, string>;
    meta: Record<string, unknown>; // shared state across middlewares in a chain
    rewrite?: URL;
    responseHeaders?: Headers;
}

export interface MiddlewareRouteConfig {
    common?: MiddlewareFunc[];           // runs on every request before route matching
    routes?: MiddlewareRoute[];  // route-specific middleware chains
    fallback?: MiddlewareFunc|null;          // runs if no route matched
  }