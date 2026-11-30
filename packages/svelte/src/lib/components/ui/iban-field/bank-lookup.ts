/**
 * bank-lookup — runs the product's `resolveBank` for the bank code the person
 * has typed, and nothing else.
 *
 * Core keeps no bank data: the product passes a resolver (the reference app: the
 * Bundesbank BLZ file for DE). This controller only decides WHEN to ask and
 * which answer still counts:
 *  - it asks once the country's bank code is complete, and again only when
 *    that code changes;
 *  - a new code (or deleting back into it) aborts the call in flight, so a
 *    late answer for an old code can never name the wrong bank;
 *  - answers are remembered per code, so deleting and retyping costs nothing;
 *  - a thrown error or an abort is quiet: the moment is skipped, the verdict
 *    never waits on the network (a pending lookup counts as valid).
 */
import { ibanBankCode, type BankLookup } from "./iban.js";

export type ResolveBank = (
  country: string,
  bankCode: string,
  signal: AbortSignal,
) => Promise<{ name: string; bic?: string } | "unknown" | "unsupported">;

export interface BankLookupController {
  readonly state: BankLookup;
  /** Call on every value change with the raw IBAN. */
  update(raw: string): void;
  /** Abort anything in flight (unmount). */
  dispose(): void;
}

export function createBankLookup(
  resolve: ResolveBank | undefined,
  onChange: (state: BankLookup) => void,
): BankLookupController {
  let key = "";
  let inflight: AbortController | null = null;
  let state: BankLookup = { status: "idle" };
  const cache = new Map<string, BankLookup>();

  const set = (next: BankLookup) => {
    state = next;
    onChange(next);
  };

  return {
    get state() {
      return state;
    },
    update(raw) {
      const code = ibanBankCode(raw);
      const cc = raw.slice(0, 2);
      const k = code ? `${cc}:${code}` : "";
      if (k === key) return;
      key = k;
      inflight?.abort();
      inflight = null;
      if (!code || !resolve) {
        if (state.status !== "idle") set({ status: "idle" });
        return;
      }
      const known = cache.get(k);
      if (known) {
        set(known);
        return;
      }
      const ctrl = new AbortController();
      inflight = ctrl;
      set({ status: "pending" });
      resolve(cc, code, ctrl.signal).then(
        (r) => {
          if (ctrl.signal.aborted) return;
          inflight = null;
          const next: BankLookup =
            r === "unknown" || r === "unsupported"
              ? { status: r }
              : {
                  status: "found",
                  name: r.name,
                  ...(r.bic ? { bic: r.bic } : {}),
                };
          cache.set(k, next);
          set(next);
        },
        () => {
          if (ctrl.signal.aborted) return;
          inflight = null;
          set({ status: "error" });
        },
      );
    },
    dispose() {
      inflight?.abort();
      inflight = null;
    },
  };
}
