import type { ComponentProps } from "svelte";
import type PeriodClose from "./PeriodClose.svelte";
import type {
  Act,
  Check,
  EarlierMonth,
  Flow,
  Month,
} from "./PeriodClose.svelte";

type Props = ComponentProps<typeof PeriodClose>;

const TODAY = "2026-09-14";
const ME = "Imani Rookwood";

// The numbers are the claims list's own: of August's claims 3 are still being checked, and what was
// approved or paid adds up to what went out here. The bounced payment is the overview's.
const flows: Flow[] = [
  { id: "members", label: "Membership fees", cents: 324_000 },
  { id: "workshops", label: "Workshop fees", cents: 289_500 },
  { id: "donations", label: "Donations", cents: 136_000 },
  { id: "materials", label: "Materials", cents: -218_430 },
  { id: "equipment", label: "Equipment", cents: -147_690 },
  { id: "travel", label: "Travel and transport", cents: -120_340 },
  { id: "rooms", label: "Rooms", cents: -72_800 },
  { id: "food", label: "Food and drink", cents: -36_800 },
];
/** With the three claims approved: two of them were for travel, one for a hall. */
const complete: Flow[] = [
  { id: "members", label: "Membership fees", cents: 324_000 },
  { id: "workshops", label: "Workshop fees", cents: 289_500 },
  { id: "donations", label: "Donations", cents: 136_000 },
  { id: "materials", label: "Materials", cents: -218_430 },
  { id: "travel", label: "Travel and transport", cents: -149_340 },
  { id: "equipment", label: "Equipment", cents: -147_690 },
  { id: "rooms", label: "Rooms", cents: -94_670 },
  { id: "food", label: "Food and drink", cents: -36_800 },
];
const sum = (list: Flow[]) =>
  list.reduce((total, flow) => total + flow.cents, 0);

const settled: Check[] = [
  { ok: true, label: "July is closed" },
  {
    ok: true,
    label: "The books match the bank",
    sub: "€18,264.75 on 31 August",
  },
  { ok: true, label: "Every booking has a category" },
];

const blocked: Check[] = [
  ...settled,
  {
    ok: false,
    label: "3 claims wait for a decision",
    sub: "€508.70 is not in the figures yet.",
    fixHref: "#claims?status=waiting&month=2026-08",
    fixLabel: "Decide on 3 claims",
  },
  {
    ok: false,
    label: "One payment came back",
    sub: "Its account is closed. €161.80 has to go out again.",
    fixHref: "#CL-2026-0380",
    fixLabel: "Send it again",
  },
];

const cleared: Check[] = [
  ...settled,
  { ok: true, label: "Every claim is decided" },
  { ok: true, label: "Every payment went out" },
];

const august: Month = {
  period: "2026-08",
  state: "open",
  checks: blocked,
  flows,
  leftCents: sum(flows),
  before: { cents: 121_290, period: "July" },
  ledgerHref: "#ledger?month=2026-08",
};

const earlier: EarlierMonth[] = [
  {
    period: "2026-07",
    leftCents: 121_290,
    closedOn: "2026-08-06",
    href: "#month-end?month=2026-07",
  },
  {
    period: "2026-06",
    leftCents: 204_815,
    closedOn: "2026-07-04",
    href: "#month-end?month=2026-06",
  },
  {
    period: "2026-05",
    leftCents: -38_640,
    closedOn: "2026-06-05",
    href: "#month-end?month=2026-05",
  },
  {
    period: "2026-04",
    leftCents: 97_260,
    closedOn: "2026-05-07",
    href: "#month-end?month=2026-04",
  },
];

/** Every month from the first one on until `last`. */
function closedUntil(last: string): string[] {
  const months: string[] = [];
  for (let year = 2024; year <= 2026; year++)
    for (let m = 1; m <= 12; m++) {
      const at = `${year}-${String(m).padStart(2, "0")}`;
      if (at <= last) months.push(at);
    }
  return months;
}

const july: Flow[] = [
  { id: "members", label: "Membership fees", cents: 318_000 },
  { id: "workshops", label: "Workshop fees", cents: 241_500 },
  { id: "donations", label: "Donations", cents: 88_000 },
  { id: "materials", label: "Materials", cents: -196_210 },
  { id: "equipment", label: "Equipment", cents: -141_000 },
  { id: "travel", label: "Travel and transport", cents: -98_700 },
  { id: "rooms", label: "Rooms", cents: -61_500 },
  { id: "food", label: "Food and drink", cents: -28_800 },
];

const september: Flow[] = [
  { id: "members", label: "Membership fees", cents: 158_000 },
  { id: "workshops", label: "Workshop fees", cents: 96_500 },
  { id: "donations", label: "Donations", cents: 22_000 },
  { id: "materials", label: "Materials", cents: -31_250 },
  { id: "travel", label: "Travel and transport", cents: -18_460 },
];

/**
 * Props for every state the manifest lists. `demo.go` shows another state in
 * place, the way a form action's answer would: the Atlas has no server.
 */
export function states(demo: {
  go: (state: string) => void;
}): Record<string, Props> {
  /** What was typed when the month was reopened here. */
  let reason = "The invoice for the van is booked twice.";
  const base: Props = {
    today: TODAY,
    period: "2026-08",
    month: august,
    earlier,
    closedMonths: closedUntil("2026-07"),
    firstPeriod: "2024-01",
    periodHref: (period) => `#month-end?month=${period}`,
    onact: (act: Act, event) => {
      event.preventDefault();
      if (act === "reopen") {
        const post = new FormData(event.currentTarget as HTMLFormElement);
        reason = String(post.get("reason"));
      }
      demo.go(act === "close" ? "closed" : "reopened");
    },
    onretry: () => demo.go("default"),
  };
  const ready: Month = {
    ...august,
    checks: cleared,
    flows: complete,
    leftCents: sum(complete),
  };
  const closed: Month = {
    ...ready,
    state: "closed",
    closed: { on: TODAY, by: ME, reportHref: "#reports/2026-08" },
  };
  return {
    default: base,
    ready: { ...base, month: ready },
    closed: {
      ...base,
      month: closed,
      closedMonths: closedUntil("2026-08"),
    },
    before: {
      ...base,
      period: "2026-07",
      month: {
        ...closed,
        period: "2026-07",
        closed: {
          on: "2026-08-06",
          by: ME,
          reportHref: "#reports/2026-07",
        },
        leftCents: 121_290,
        flows: july,
        before: { cents: 204_815, period: "June" },
        ledgerHref: "#ledger?month=2026-07",
      },
      earlier: earlier.slice(1),
      closedMonths: closedUntil("2026-08"),
    },
    reopened: {
      ...base,
      get month(): Month {
        return { ...ready, reopened: { on: TODAY, by: ME, reason } };
      },
    },
    refused: {
      ...base,
      month: {
        ...ready,
        checks: [
          ...cleared.filter(
            (check) => check.label !== "Every claim is decided",
          ),
          {
            ok: false,
            label: "One claim waits for a decision",
            sub: "€72.40. It came in on 31 August, by post.",
            fixHref: "#CL-2026-0413",
            fixLabel: "Decide on the claim",
          },
        ],
      },
      refusal: {
        ok: false,
        act: "close",
        period: "2026-08",
        message:
          "Wanjiru Pettibone has just added a claim that belongs to August.",
      },
    },
    running: {
      ...base,
      period: "2026-09",
      month: {
        period: "2026-09",
        state: "running",
        checks: [
          {
            ok: false,
            label: "August is still open",
            sub: "A month can only be closed after the one before it.",
            fixHref: "#month-end?month=2026-08",
            fixLabel: "Go to August",
          },
          { ok: true, label: "Every booking has a category" },
        ],
        flows: september,
        leftCents: sum(september),
        ledgerHref: "#ledger?month=2026-09",
      },
      earlier: [
        {
          period: "2026-08",
          leftCents: august.leftCents,
          href: "#month-end?month=2026-08",
        },
        ...earlier.slice(0, 3),
      ],
    },
    "read-only": {
      ...base,
      closers: [ME, "Wanjiru Pettibone"],
    },
    empty: {
      ...base,
      period: "2024-01",
      month: {
        period: "2024-01",
        state: "open",
        checks: [{ ok: true, label: "The books match the bank", sub: "€0.00" }],
        flows: [],
        leftCents: 0,
        ledgerHref: "#ledger?month=2024-01",
      },
      earlier: [],
      closedMonths: [],
    },
    loading: { ...base, month: undefined },
    error: {
      ...base,
      month: undefined,
      problem: {
        title: "August did not load",
        description:
          "The connection dropped. Nothing in the books has changed.",
      },
    },
    long: {
      ...base,
      month: {
        ...august,
        checks: [
          {
            ok: false,
            label:
              "1,187 claims from the anniversary weekend and the open day wait for a decision",
            sub: "€1,284,990.50 that the figures do not have yet. The oldest came in on 2 August, and the people who handed them in were promised an answer within ten working days.",
            fixHref: "#claims?status=waiting&month=2026-08",
            fixLabel: "Decide on 1,187 claims",
          },
          {
            ok: false,
            label:
              "The account for restricted donations is €12,480.00 short of the bank",
            sub: "The books say €1,048,220.10 on 31 August, the statement €1,060,700.10.",
            fixHref: "#ledger?account=restricted",
            fixLabel: "Compare the bookings",
          },
          ...settled.filter(
            (check) => check.label !== "The books match the bank",
          ),
        ],
        flows: [
          {
            id: "grants",
            label: "Public grants for neighbourhood learning",
            cents: 184_250_000,
          },
          { id: "members", label: "Membership fees", cents: 9_324_000 },
          {
            id: "restoration",
            label: "Restoration of the riverside exhibition pavilion",
            cents: -248_499_075,
          },
          { id: "materials", label: "Materials", cents: -7_218_430 },
          { id: "food", label: "Food and drink", cents: -450 },
        ],
        leftCents: -62_143_955,
        reopened: {
          on: "2026-09-12",
          by: "Maximiliane Ottilie Hohenfels-Wintersteiger",
          reason:
            "The glazing of the workshop skylight was booked in the wrong month, and the insurance has asked for a report that shows it where it belongs.",
        },
      },
    },
  };
}
