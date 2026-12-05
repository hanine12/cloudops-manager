import { NextResponse, type NextRequest } from 'next/server';

const PUBLIC_PATHS = ['/login', '/register'];

// Runs before every page. It only checks that a token cookie EXISTS: it is a
// convenience gate for the UI. The real security is in the backend guards.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get('cloudops_token')?.value;
  const isPublic = PUBLIC_PATHS.includes(pathname);

  // Not logged in and the page is private: go to login, remember where.
  if (!token && !isPublic) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('from', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Already logged in: no reason to see the login or register page.
  if (token && isPublic) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  return NextResponse.next();
}

export const config = {
  // Skip Next.js internals and files with an extension (images, favicon...).
  matcher: ['/((?!api|_next/static|_next/image|.*\\..*).*)'],
};