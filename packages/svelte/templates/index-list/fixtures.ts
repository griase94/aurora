import type { ComponentProps } from "svelte";
import { createListQuery } from "@aurora/svelte/list-query";
import {
  buildIndex,
  parse,
  runClientQuery,
  type ListQueryResult,
  type ListQueryState,
} from "@aurora/svelte/query";
import {
  CLAIMS_LIST,
  claimantOptions,
  claimField,
  claimsContext,
  isWaiting,
  type Claim,
} from "./claims-list.js";
import type IndexList from "./IndexList.svelte";

type Props = ComponentProps<typeof IndexList>;

const TODAY = "2026-09-14";
const DAY_MS = 86_400_000;

/** A small seeded generator (mulberry32): the same claims on every run. */
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const PEOPLE = [
  "Noor Castellan",
  "Tobiah Fenwright",
  "Ayumi Hollowell",
  "Ikenna Brackwater",
  "Saoirse Vantongeren",
  "Mateus Quillfeather",
  "Priyanka Marlstone",
  "Leopold Ashgrove",
  "Zeynep Tallowmere",
  "Wanjiru Pettibone",
  "Emrys Dovecote",
  "Linh Harrowgate",
];

/** Purposes with the range they usually cost, in cents. */
const PURPOSES: readonly [what: string, from: number, to: number][] = [
  ["Paint and brushes for the open day", 1_800, 9_400],
  ["Train tickets to the regional meeting", 2_400, 18_600],
  ["Postage for the spring newsletter", 450, 6_200],
  ["Lantern paper and wire", 900, 7_800],
  ["Hall hire for the autumn workshop", 12_000, 64_000],
  ["Coffee and tea for the volunteers", 450, 4_800],
  ["Replacement projector lamp", 8_900, 21_000],
  ["Printing of the exhibition guide", 6_500, 48_000],
  ["Moss trays and potting soil", 1_200, 11_500],
  ["Van hire for the stage platform", 7_900, 32_000],
  ["First-aid course for two helpers", 9_000, 24_000],
  ["Sound desk repair", 14_000, 86_000],
  ["Tablecloths and candle holders", 1_500, 8_300],
  ["Overnight stay for the guest speaker", 7_800, 19_500],
  ["Batteries and cable ties", 450, 3_100],
  ["Second-hand kiln for the pottery group", 90_000, 240_000],
];

function makeClaims(count: number): Claim[] {
  const random = seeded(412);
  const pick = <T>(list: readonly T[]) =>
    list[Math.floor(random() * list.length)]!;
  const today = Date.parse(TODAY);
  const ages = Array.from({ length: count }, () =>
    Math.floor(random() * 60),
  ).sort((a, b) => b - a);
  return ages.map((age, i) => {
    const [what, from, to] = pick(PURPOSES);
    const roll = random();
    // The older a claim, the likelier it is settled.
    const status: Claim["status"] =
      roll > 0.93
        ? "returned"
        : age < 9
          ? roll < 0.65
            ? "new"
            : "checking"
          : age < 24
            ? roll < 0.35
              ? "checking"
              : roll < 0.75
                ? "approved"
                : "paid"
            : roll < 0.08
              ? "checking"
              : "paid";
    return {
      id: `claim-${i + 1}`,
      reference: `CL-2026-${String(349 + i).padStart(4, "0")}`,
      what,
      person: pick(PEOPLE),
      submittedAt: new Date(today - age * DAY_MS).toISOString().slice(0, 10),
      amountCents: Math.round((from + random() * (to - from)) / 10) * 10,
      status,
      ...(status !== "paid" &&
        status !== "approved" &&
        random() < 0.12 && { missingProof: true }),
    };
  });
}

// The newest is the claim the other templates show: the public form sends it, the record page opens it.
// The two after it are what a first screen should hold besides claims that simply wait: one without
// its receipt, and one that was sent back and cannot be approved.
const CLAIMS: Claim[] = makeClaims(64)
  .reverse()
  .map((claim, i): Claim => {
    if (i === 0)
      return {
        id: claim.id,
        reference: claim.reference,
        what: "Paint and brushes for the open day",
        person: "Noor Castellan",
        submittedAt: TODAY,
        amountCents: 4_860,
        status: "new",
      };
    if (i === 1) return { ...claim, status: "checking", missingProof: true };
    if (i === 2) return { ...claim, status: "returned", missingProof: false };
    return claim;
  });

const LONG_CLAIMS: Claim[] = [
  {
    id: "long-1",
    reference: "CL-2026-0419",
    what: "Replacement glazing for the workshop skylight after the storm, including delivery, fitting and disposal of the broken panes",
    person: "Maximiliane Ottilie Hohenfels-Wintersteiger",
    submittedAt: "2026-09-13",
    amountCents: 128_499_000,
    status: "checking",
    missingProof: true,
  },
  {
    id: "long-2",
    reference: "CL-2026-0418",
    what: "Accessibility-improvement consultancy for the riverside exhibition pavilion",
    person: "Oluwaseun Adebayo-Featherstonehaugh Brackwater",
    submittedAt: "2026-09-12",
    amountCents: 198_050,
    status: "returned",
  },
  {
    id: "long-3",
    reference: "CL-2026-0417",
    what: "Tea",
    person: "Li Wu",
    submittedAt: "2026-09-12",
    amountCents: 450,
    status: "paid",
  },
  {
    id: "long-4",
    reference: "CL-2026-0416",
    what: "Printing, folding, numbering and hand delivery of 1,200 invitations to the anniversary evening in the lantern garden",
    person: "Tobiah Fenwright",
    submittedAt: "2026-09-10",
    amountCents: 64_380,
    status: "new",
    missingProof: true,
  },
  {
    id: "long-5",
    reference: "CL-2026-0415",
    what: "Travel, two nights and meals for the visiting restoration team",
    person: "Saoirse Vantongeren",
    submittedAt: "2026-09-08",
    amountCents: 118_725,
    status: "approved",
  },
];

/** A claims list over rows in memory: its URL never leaves the page. */
function claimsQuery(claims: readonly Claim[] | undefined, search = "") {
  const ctx = claimsContext(TODAY);
  let rows = claims ?? [];
  let index = buildIndex(CLAIMS_LIST, rows, { get: claimField });
  let url = new URL(`https://claims.invalid/claims${search}`);
  // Before the first answer nothing is known, the counts included.
  const answer = (state: ListQueryState): ListQueryResult<Claim> =>
    claims
      ? runClientQuery(index, state, { ctx })
      : { rows: [], total: 0, totalAll: 0, page: 1, hasMore: false };
  const land = () => query.update(url, answer(parse(CLAIMS_LIST, url)));
  const query = createListQuery<Claim>(
    CLAIMS_LIST,
    url,
    answer(parse(CLAIMS_LIST, url)),
    {
      ctx,
      compute: answer,
      navigate(next) {
        url = new URL(next, url);
        queueMicrotask(land);
      },
    },
  );
  return {
    query,
    /** What a server would do: approve the picked claims that still wait, then answer with the list as it is now. */
    approve(ids: string[]) {
      const picked = new Set(ids);
      rows = rows.map((c) =>
        picked.has(c.id) && isWaiting(c) ? { ...c, status: "approved" } : c,
      );
      index = buildIndex(CLAIMS_LIST, rows, { get: claimField });
      land();
    },
  };
}

/** An answer that takes as long as a server's. */
const later = <T>(answer: () => T) =>
  new Promise<T>((resolve) => setTimeout(() => resolve(answer()), 700));

/**
 * Props for every state the manifest lists. `demo.go` shows another state in
 * place, the way a load's answer would: the Atlas has no server.
 */
export function states(demo: {
  go: (state: string) => void;
}): Record<string, Props> {
  const props = (
    claims: readonly Claim[] | undefined,
    search?: string,
    /** What this state changes; a function gets the list's own approval to build on. */
    change:
      | Partial<Props>
      | ((approve: (ids: string[]) => void) => Partial<Props>) = {},
  ): Props => {
    const list = claimsQuery(claims, search);
    const more = typeof change === "function" ? change(list.approve) : change;
    return {
      query: list.query,
      people: claimantOptions(
        (claims ?? []).map((c) => c.person),
        "en-GB",
      ),
      newHref: "#new-claim",
      detailHref: (claim) => `#${claim.reference}`,
      onapprove: (ids) => later(() => list.approve(ids)),
      onexport: () => {},
      today: TODAY,
      ...more,
    };
  };
  const onretry = () => later(() => demo.go("default"));
  // The first three that wait. The second has no receipt; the claim after it was sent back and cannot be ticked.
  const picked = CLAIMS.filter(isWaiting)
    .slice(0, 3)
    .map((c) => c.id);
  return {
    default: props(CLAIMS),
    selecting: props(CLAIMS, "", { picked }),
    approving: props(CLAIMS, "", { picked, approving: true }),
    // The first press is refused, the next goes through: what a retry after a hiccup looks like.
    "approve-failed": props(CLAIMS, "", (approve) => {
      let refused = false;
      return {
        picked,
        onapprove: (ids) =>
          later(() => {
            if (refused) return approve(ids);
            refused = true;
            return false;
          }),
      };
    }),
    filtered: props(CLAIMS, "?status=new&q=for"),
    none: props(CLAIMS, "?q=trampoline"),
    empty: props([]),
    loading: props(undefined, "", { status: "loading" }),
    error: props(CLAIMS, "", { status: "error", onretry }),
    failed: props(undefined, "", { status: "error", onretry }),
    offline: props(undefined, "", { status: "offline", onretry }),
    long: props(LONG_CLAIMS),
  };
}
