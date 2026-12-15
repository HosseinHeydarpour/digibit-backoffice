const SESSION_KEY = 'digibit.office.session';
const LEGACY_TOKEN_KEYS = ['digibit.office.token', 'digibit.office.token.refresh'];

/**
 * Auth tokens live in HttpOnly cookies that page scripts cannot read. This hint
 * only records that a session existed, so boot and logout know whether to ask
 * the server instead of treating every anonymous visit as an expired session.
 */
export function hasSessionHint(): boolean {
  try {
    return localStorage.getItem(SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export function markSessionHint(): void {
  try {
    localStorage.setItem(SESSION_KEY, '1');
  } catch {
    // A blocked storage only means a reload cannot remember this session.
  }
}

export function clearSessionHint(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // Storage can throw in private mode; the cookies are still cleared server-side.
  }

  clearLegacyTokens();
}

/** Removes tokens left behind by builds that stored them in localStorage. */
export function clearLegacyTokens(): void {
  try {
    for (const key of LEGACY_TOKEN_KEYS) {
      localStorage.removeItem(key);
    }
  } catch {
    // Storage can throw in private mode; there is then nothing to clean.
  }
}
