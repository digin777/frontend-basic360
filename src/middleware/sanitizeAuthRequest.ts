import { NextRequest, NextResponse } from 'next/server';

/**
 * Safety net for credentials in the address bar.
 *
 * A sign-in form submitted by the browser itself (before the page's scripts have loaded) used to GET
 * `/login?email=...&password=...`, which puts the password in the URL, browser history, server logs and Referer headers.
 * The forms now POST, but old links, bookmarks and history entries may still carry them, so:
 *  - a request whose query string holds a secret is answered with a redirect to the same page without it
 *    (the password never reaches a page or an analytics script), and
 *  - a native (non-script) POST to a sign-in page is redirected back to the page, dropping the body.
 */
const SECRET_PARAMS = ['password', 'passwd', 'pass', 'pwd', 'newpassword', 'confirmpassword', 'currentpassword', 'otp', 'resettoken'];
const AUTH_PAGES = ['/login', '/signup', '/forgot-password', '/reset-password'];

const isAuthPage = (pathname: string) => AUTH_PAGES.some((p) => pathname === p || pathname.startsWith(`${p}/`));

export const sanitizeAuthRequest = (request: NextRequest): NextResponse | null => {
  const url = request.nextUrl.clone();
  const { pathname, searchParams } = url;

  const leaked = [...searchParams.keys()].some((k) => SECRET_PARAMS.includes(k.toLowerCase()));
  if (leaked) {
    // The e-mail came from the same native submission, so it goes too; callbackUrl and the like are kept.
    for (const key of [...searchParams.keys()]) {
      if (SECRET_PARAMS.includes(key.toLowerCase()) || key.toLowerCase() === 'email') searchParams.delete(key);
    }
    const res = NextResponse.redirect(url, 303);
    res.headers.set('Cache-Control', 'no-store');
    return res;
  }

  if (isAuthPage(pathname) && request.method !== 'GET' && request.method !== 'HEAD' && request.method !== 'OPTIONS') {
    url.search = '';
    const res = NextResponse.redirect(url, 303);
    res.headers.set('Cache-Control', 'no-store');
    return res;
  }

  return null;
};
