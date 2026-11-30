/**
 * A tiny bank-code fixture for stories, tests and the Decision Lab (not
 * exported from the kit). Core has no bank data: a product passes its own
 * `resolveBank` (the reference app: the Bundesbank Bankleitzahlendatei as a lazy
 * chunk). This one knows a handful of German codes, answers `unknown` for
 * any other German code and `unsupported` for every other country, after a
 * short delay so the spinner rule (300 ms) and the fade are visible.
 */
import type { ResolveBank } from "./bank-lookup.js";

export const DEMO_BANKS: Readonly<
  Record<string, { name: string; bic: string }>
> = {
  "37040044": { name: "Commerzbank", bic: "COBADEFFXXX" },
  "70150000": { name: "Stadtsparkasse München", bic: "SSKMDEMMXXX" },
  "70190000": { name: "Münchner Bank", bic: "GENODEF1M01" },
  "43060967": { name: "GLS Gemeinschaftsbank", bic: "GENODEM1GLS" },
  "12030000": { name: "Deutsche Kreditbank", bic: "BYLADEM1001" },
  "10010010": { name: "Postbank", bic: "PBNKDEFFXXX" },
};

/** Valid IBANs (mod-97 = 1) for the codes above, plus the cases the stories show. */
export const DEMO_IBANS = {
  commerzbank: "DE89370400440532013000",
  sparkasse: "DE20701500000012345678",
  /** Constructed, not copied: the GLS bank code 43060967 and the account number
   *  0000012345, with check digits 44 computed by ISO 7064 mod 97-10. */
  gls: "DE44430609670000012345",
  /** A checksum that fails with a known bank code (one digit off at the end). */
  wrongDigit: "DE89370400440532013001",
  /** The Commerzbank IBAN with two bank-code digits swapped: unknown code, checksum fails. */
  swappedBankCode: "DE89374000440532013000",
  /** Checksum passes, but the bank code is not in the data: `unusual`. */
  unknownBank: "DE44999999990532013000",
  austria: "AT611904300234573201",
  malta: "MT84MALT011000012345MTLCAST001S",
  /** 27 places: the length where a long IBAN shows whole at rest in one option and fades in another. */
  france: "FR1420041010050500013M02606",
} as const;

export function demoResolveBank(delayMs = 240): ResolveBank {
  return (country, code, signal) =>
    new Promise((resolve, reject) => {
      const t = setTimeout(() => {
        if (country !== "DE") resolve("unsupported");
        else resolve(DEMO_BANKS[code] ?? "unknown");
      }, delayMs);
      signal.addEventListener("abort", () => {
        clearTimeout(t);
        reject(new DOMException("aborted", "AbortError"));
      });
    });
}
