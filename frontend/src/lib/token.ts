// The JWT lives in a cookie (not localStorage) so that the Next.js
// middleware can read it to protect pages.
const COOKIE_NAME = 'cloudops_token';

export function getToken(): string | null {
  if (typeof document === 'undefined') return null; // server side
  const match = document.cookie.match(
    new RegExp(`(?:^|; )${COOKIE_NAME}=([^;]*)`),
  );
  return match ? decodeURIComponent(match[1]) : null;
}

export function setToken(token: string, days = 7) {
  document.cookie = `${COOKIE_NAME}=${encodeURIComponent(token)}; path=/; max-age=${days * 86400}; SameSite=Lax`;
}

export function clearToken() {
  document.cookie = `${COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
}