/**
 * The claims list, declared once: what it searches, filters, sorts and sums.
 * The server's `load` and the page import the same definition, so both read
 * the URL alike.
 *
 * `mode: "client"` answers every question over rows that are all loaded
 * (`runClientQuery(buildIndex(CLAIMS_LIST, rows, { get: claimField }), state)`). A list that
 * filters in a database sets `mode: "server"`, answers `parse(CLAIMS_LIST, url)`
 * in its `load`, and leaves `compute` out of `createListQuery`; the screen
 * stays as it is. Its answer then carries what the client's does: the rows,
 * `total` and `totalAll`, `facetCounts.status` (the chips' numbers and the
 * head's "waiting for approval") and `sumCents` (what the waiting claims add
 * up to). Without the last two the head says only how many claims there are.
 */
import type {
  FacetOption,
  FieldGetter,
  ListQueryContext,
  ListQueryDef,
} from "@aurora/svelte/query";
import type { StatusPillProps } from "@aurora/svelte/status-pill";

export type Claim = {
  id: string;
  /** The number people quote: `CL-2026-0412`. */
  reference: string;
  /** What was paid for; the row's title. */
  what: string;
  person: string;
  /** ISO date, `YYYY-MM-DD`. */
  submittedAt: string;
  /** Integer minor units (cents). */
  amountCents: number;
  status: "new" | "checking" | "approved" | "paid" | "returned";
  /** No receipt is attached yet. */
  missingProof?: boolean;
};

/**
 * One word and one tone per status, for the pill and the quick filter.
 * `settled`: nobody has to act on it any more. In a list such a status is
 * quiet (a neutral pill that keeps the mark it earned), so the rows that wait
 * for someone are the ones with colour.
 */
export const CLAIM_STATUS: Record<
  Claim["status"],
  {
    label: string;
    tone: NonNullable<StatusPillProps["tone"]>;
    settled?: boolean;
  }
> = {
  new: { label: "New", tone: "info" },
  checking: { label: "Checking", tone: "open" },
  approved: { label: "Approved", tone: "success", settled: true },
  paid: { label: "Paid", tone: "neutral", settled: true },
  returned: { label: "Returned", tone: "warn" },
};

/** The statuses that wait for a decision: what the head sums and what can be approved. */
export const WAITING: readonly Claim["status"][] = ["new", "checking"];
export const isWaiting = (claim: Claim) => WAITING.includes(claim.status);

/** One word for a claim without a receipt: the filter and the row's pill say the same. */
export const NO_RECEIPT = "No receipt";

export const CLAIMS_LIST: ListQueryDef = {
  key: "claims",
  mode: "client",
  search: {
    fields: [
      // The hints stand after the first word of the search field's line: "Reference, purpose, person".
      {
        key: "what",
        label: "Purpose",
        kind: "text",
        hint: { label: "purpose" },
      },
      {
        key: "person",
        label: "Person",
        kind: "text",
        hint: { label: "person" },
      },
      { key: "reference", label: "Reference", kind: "id" },
    ],
  },
  facets: [
    {
      kind: "enum",
      key: "status",
      label: "Status",
      quick: true,
      multiple: false,
      options: Object.entries(CLAIM_STATUS).map(([value, { label }]) => ({
        value,
        label,
      })),
    },
    // The people come with the data: the screen's `people`.
    { kind: "enum", key: "claimant", label: "Person", options: "runtime" },
    {
      kind: "date-range",
      key: "submitted",
      label: "Submitted",
      presets: ["this-month", "last-month", "last-30"],
    },
    { kind: "money-range", key: "amount", label: "Amount" },
    { kind: "flag", key: "missingProof", label: NO_RECEIPT },
  ],
  primary: ["claimant", "submitted", "amount", "missingProof"],
  sort: [
    {
      key: "submitted",
      label: "Submitted",
      dir: "desc",
      effect: { asc: "Oldest first", desc: "Newest first" },
    },
    {
      key: "amount",
      label: "Amount",
      dir: "desc",
      effect: { asc: "Lowest first", desc: "Highest first" },
    },
    {
      key: "person",
      label: "Person",
      dir: "asc",
      effect: { asc: "Name A–Z", desc: "Name Z–A" },
    },
  ],
  defaultSort: { key: "submitted", dir: "desc" },
  pageSize: 25,
  // Only waiting claims count: the getter answers `null` for the others.
  sum: { field: "waitingCents", label: "waiting" },
  noun: { one: "claim", other: "claims" },
  // The query row stands while the first rows load, and keeps its place while
  // the list is still short.
  tier: "facets",
};

/** A person as the `claimant` filter names them in the URL. With real data: the person's id. */
export const claimantId = (person: string) =>
  person
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");

/** The claimant filter's options, from the people who handed something in, sorted the way `locale` sorts names. */
export const claimantOptions = (
  people: readonly string[],
  locale?: string,
): readonly FacetOption[] =>
  [...new Set(people)]
    .sort((a, b) => a.localeCompare(b, locale))
    .map((person) => ({ value: claimantId(person), label: person }));

/** What each key of the definition reads from a row (`buildIndex(def, rows, { get })`). */
export const claimField: FieldGetter<Claim> = (claim, key) => {
  switch (key) {
    case "claimant":
      return claimantId(claim.person);
    case "submitted":
      return claim.submittedAt;
    case "amount":
      return claim.amountCents;
    case "waitingCents":
      return isWaiting(claim) ? claim.amountCents : null;
    default:
      return claim[key as keyof Claim];
  }
};

/** What the relative dates ("this month") and dates typed without a year mean. */
export const claimsContext = (today: string | undefined): ListQueryContext =>
  today ? { today, scopeYear: Number(today.slice(0, 4)) } : {};
