/**
 * `fetchJsonOrSignIn`: a page's JSON request that knows a session can run
 * out.
 *
 * A signed-out request to an `/app` endpoint answers with the hooks' 303 to
 * the sign-in page. Followed, that is a 200 of HTML: `res.ok` holds,
 * `res.json()` throws, and every retry shows the same „Versuch es gleich
 * nochmal“ for a cause no retry can fix (r1 K10 on the Inbox, r2 on
 * Mitglieder's „Bearbeiten“ and „Erinnern“). Not followed, the redirect is
 * an `opaqueredirect`, and the page can send the person to sign in.
 *
 * Core and domain-free: the sign-in step comes in as a callback (the route
 * passes `goto`), so nothing here imports `$app/*`.
 */

/** The request ended in a sign-in; the caller shows no error of its own. */
export class SignedOutError extends Error {
  constructor() {
    super("signed out");
    this.name = "SignedOutError";
  }
}

/** The sign-in page with the address to come back to. */
export function signInHref(back: string): string {
  return `/sign-in?redirectTo=${encodeURIComponent(back)}`;
}

export async function fetchJsonOrSignIn<T>(
  url: string,
  options: {
    signal?: AbortSignal;
    /** The session ran out: send the person to sign in (`goto(signInHref(…))`). */
    onSignedOut: () => void;
    fetch?: typeof fetch;
  },
): Promise<T> {
  const res = await (options.fetch ?? fetch)(url, {
    headers: { accept: "application/json" },
    redirect: "manual",
    signal: options.signal,
  });
  if (res.type === "opaqueredirect" || res.status === 401) {
    options.onSignedOut();
    throw new SignedOutError();
  }
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return (await res.json()) as T;
}
