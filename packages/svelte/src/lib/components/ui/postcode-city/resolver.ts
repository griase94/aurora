/**
 * PostcodeCity, the data seam.
 *
 * Core defines only the question, never the answer: a product passes
 * `resolvePostcode(country, code, signal)`, and the kit stays free of any
 * postcode table. The tri-state is the same as `resolveBank`:
 *
 *  - `string[]`      the towns this code belongs to, most likely first;
 *  - `'unknown'`     the data POSITIVELY lacks this code (a soft hint);
 *  - `'unsupported'` there is no data for this country (the moment is skipped);
 *  - a throw         error, offline, aborted (the field is an ordinary field).
 *
 * "Unknown" is only ever said when the data knows it does not know.
 *
 * `createPostcodeLookup` wraps a resolver for a field: one lookup in flight,
 * the previous one aborted on every new code, settled answers cached, and
 * errors turned into outcomes so a component never needs a try/catch.
 */

export type PostcodeResolution = readonly string[] | "unknown" | "unsupported";

export type ResolvePostcode = (
  country: string,
  code: string,
  signal: AbortSignal,
) => Promise<PostcodeResolution>;

/** A postcode → towns table per country; what a generated dataset chunk exports. */
export type PostcodeTables = Readonly<
  Partial<Record<string, Readonly<Record<string, readonly string[]>>>>
>;

/**
 * Tidy a resolver's answer: trim, drop empty names, drop exact repeats (order
 * kept). An empty list means the data has nothing for the code: `'unknown'`.
 */
export function cleanResolution(
  result: PostcodeResolution,
): PostcodeResolution {
  if (result === "unknown" || result === "unsupported") return result;
  if (!Array.isArray(result)) return "unknown";
  const seen = new Set<string>();
  const towns: string[] = [];
  for (const raw of result) {
    const town = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
    if (!town || seen.has(town)) continue;
    seen.add(town);
    towns.push(town);
  }
  return towns.length ? towns : "unknown";
}

/** A resolver over in-memory tables: a country without a table is `'unsupported'`. */
export function tableResolver(tables: PostcodeTables): ResolvePostcode {
  return async (country, code, signal) => {
    if (signal.aborted) throw abortError();
    const table = tables[country];
    if (!table) return "unsupported";
    return table[code] ?? "unknown";
  };
}

/**
 * Delay every answer by `ms` (lab and stories: the moment should be seen
 * arriving; tests: a lookup that is still in flight). Honours the signal.
 */
export function withLatency(
  resolve: ResolvePostcode,
  ms: number,
): ResolvePostcode {
  return (country, code, signal) =>
    new Promise((ok, fail) => {
      if (signal.aborted) return fail(abortError());
      const timer = setTimeout(() => {
        signal.removeEventListener("abort", onAbort);
        resolve(country, code, signal).then(ok, fail);
      }, ms);
      const onAbort = () => {
        clearTimeout(timer);
        fail(abortError());
      };
      signal.addEventListener("abort", onAbort, { once: true });
    });
}

export type LookupOutcome =
  | {
      status: "resolved";
      country: string;
      code: string;
      result: PostcodeResolution;
    }
  | { status: "aborted"; country: string; code: string }
  | { status: "failed"; country: string; code: string; error: unknown };

export interface PostcodeLookup {
  /**
   * Ask for the towns of `code`. Aborts whatever is in flight. Resolves (never
   * rejects) with an outcome; an answer that arrives after a newer lookup
   * started, or after `cancel()`, is reported as `aborted` even when the
   * resolver ignored its signal.
   */
  lookup(country: string, code: string): Promise<LookupOutcome>;
  /** A settled answer for this code, synchronously, or undefined (so a known code fills without a frame of flicker). */
  peek(country: string, code: string): PostcodeResolution | undefined;
  /** Abort the lookup in flight (the person typed on, or the field unmounted). */
  cancel(): void;
}

export function createPostcodeLookup(
  resolve: ResolvePostcode,
  opts: { cacheSize?: number } = {},
): PostcodeLookup {
  const cacheSize = opts.cacheSize ?? 64;
  const cache = new Map<string, PostcodeResolution>();
  let current: AbortController | null = null;
  let generation = 0;

  const remember = (key: string, value: PostcodeResolution) => {
    cache.delete(key);
    cache.set(key, value);
    if (cache.size > cacheSize) {
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) cache.delete(oldest);
    }
  };

  return {
    peek(country, code) {
      return cache.get(`${country}:${code}`);
    },
    cancel() {
      generation++;
      current?.abort();
      current = null;
    },
    async lookup(country, code) {
      generation++;
      current?.abort();
      const mine = generation;
      const key = `${country}:${code}`;
      const hit = cache.get(key);
      if (hit !== undefined) {
        current = null;
        return { status: "resolved", country, code, result: hit };
      }
      const controller = new AbortController();
      current = controller;
      try {
        const result = cleanResolution(
          await resolve(country, code, controller.signal),
        );
        // Cache even a superseded answer: it is still the truth for that code.
        remember(key, result);
        if (mine !== generation || controller.signal.aborted)
          return { status: "aborted", country, code };
        return { status: "resolved", country, code, result };
      } catch (error) {
        if (
          mine !== generation ||
          controller.signal.aborted ||
          isAbortError(error)
        )
          return { status: "aborted", country, code };
        return { status: "failed", country, code, error };
      } finally {
        if (current === controller) current = null;
      }
    },
  };
}

function abortError(): Error {
  const error = new Error("The postcode lookup was aborted.");
  error.name = "AbortError";
  return error;
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}
