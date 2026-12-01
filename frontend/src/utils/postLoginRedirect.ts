// Remembers where a signed-out user was going (e.g. a shared /meet/... link)
// so they land there after signing in instead of the home page.
const KEY = 'echo_post_login_redirect';

const isSafePath = (path: unknown): path is string =>
  typeof path === 'string' && path.startsWith('/') && !path.startsWith('//');

export const setPostLoginRedirect = (path: string): void => {
  if (isSafePath(path)) sessionStorage.setItem(KEY, path);
};

export const peekPostLoginRedirect = (fallback = '/'): string => {
  const path = sessionStorage.getItem(KEY);
  return isSafePath(path) ? path : fallback;
};

export const consumePostLoginRedirect = (fallback = '/'): string => {
  const path = peekPostLoginRedirect(fallback);
  sessionStorage.removeItem(KEY);
  return path;
};
