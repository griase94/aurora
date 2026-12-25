import type { ComponentProps } from "svelte";
import type Overview from "./Overview.svelte";
import type {
  BlockName,
  Figure,
  LatestClaim,
  Payout,
  Task,
} from "./Overview.svelte";

type Props = ComponentProps<typeof Overview>;

// The numbers are the claims list's own on the same day: 17 claims wait, 6 of them longer than two
// weeks, 4 have no receipt, 8 are approved. The newest one is the claim the other templates show.
const TODAY = "2026-09-14";

const tasks: Task[] = [
  {
    id: "decide",
    kind: "decide",
    title: "Decide on 17 claims",
    reason: "The oldest waits since 23 July.",
    href: "#claims?status=waiting",
    act: "Start with the oldest",
    amountCents: 446_860,
    late: "6 are late",
  },
  {
    id: "receipts",
    kind: "receipt",
    title: "Ask for 4 receipts",
    reason: "These claims came without one.",
    href: "#claims?receipt=missing",
    act: "Ask for them",
    amountCents: 45_550,
  },
  {
    id: "bounced",
    kind: "payment",
    title: "Send one payment again",
    reason: "The bank returned it: that account is closed.",
    href: "#CL-2026-0380",
    act: "Open the claim",
    amountCents: 16_180,
  },
];

// What waits and what goes out on Friday stand in the tasks and the payout: no amount is on the page twice.
const figures: Figure[] = [
  {
    id: "paid",
    label: "Paid",
    cents: 3_194_620,
    of: "This year so far",
    before: { cents: 2_963_620, period: "this time last year" },
    href: "#claims?status=paid",
  },
  {
    id: "left",
    label: "Left in the budget",
    cents: 1_005_380,
    of: "Of €42,000 for 2026",
    whole: 4_200_000,
    href: "#budget",
  },
];

const payout: Payout = {
  on: "2026-09-18",
  claims: 8,
  cents: 161_100,
  checks: [
    { ok: true, label: "Every claim is approved" },
    {
      ok: false,
      label: "One person has no IBAN",
      sub: "Leopold Ashgrove, €1,054.10",
      fixHref: "#people/leopold-ashgrove",
      fixLabel: "Add the IBAN",
    },
  ],
  href: "#payouts/2026-09-18",
};

const latest: LatestClaim[] = [
  {
    reference: "CL-2026-0412",
    what: "Paint and brushes for the open day",
    person: "Noor Castellan",
    submittedAt: TODAY,
    amountCents: 4_860,
    status: "new",
    href: "#CL-2026-0412",
  },
  {
    reference: "CL-2026-0411",
    what: "Sound desk repair",
    person: "Tobiah Fenwright",
    submittedAt: "2026-09-13",
    amountCents: 38_240,
    status: "checking",
    href: "#CL-2026-0411",
  },
  {
    reference: "CL-2026-0410",
    what: "Replacement projector lamp",
    person: "Ayumi Hollowell",
    submittedAt: "2026-09-12",
    amountCents: 11_080,
    status: "returned",
    href: "#CL-2026-0410",
  },
  {
    reference: "CL-2026-0409",
    what: "Printing of the exhibition guide",
    person: "Linh Harrowgate",
    submittedAt: "2026-09-11",
    amountCents: 6_680,
    status: "checking",
    href: "#CL-2026-0409",
  },
  {
    reference: "CL-2026-0408",
    what: "Van hire for the stage platform",
    person: "Priyanka Marlstone",
    submittedAt: "2026-09-11",
    amountCents: 23_270,
    status: "new",
    href: "#CL-2026-0408",
  },
];

/**
 * Props for every state the manifest lists. `demo.go` shows another state in
 * place, the way a load's answer would: the Atlas has no server.
 */
export function states(demo: {
  go: (state: string) => void;
}): Record<string, Props> {
  const base: Props = {
    today: TODAY,
    tasks,
    figures,
    payout,
    latest,
    claimsHref: "#claims",
    onretry: (_blocks: BlockName[]) => demo.go("default"),
  };
  return {
    default: base,
    quiet: {
      ...base,
      tasks: [],
      payout: { ...payout, checks: [{ ok: true, label: "Ready to go out" }] },
      latest: latest.map((claim, i) => ({
        ...claim,
        status: i < 2 ? "approved" : "paid",
      })),
    },
    first: {
      ...base,
      tasks: [
        {
          id: "people",
          kind: "setup",
          title: "Add the people who hand in claims",
          reason: "Name, email and the account their money goes to.",
          href: "#people/new",
          act: "Add people",
        },
        {
          id: "budget",
          kind: "setup",
          title: "Set the budget for this year",
          reason: "The overview then shows what is left of it.",
          href: "#budget",
          act: "Set the budget",
        },
        {
          id: "form",
          kind: "setup",
          title: "Share the claim form",
          reason:
            "Anyone with the link can hand in a claim, without an account.",
          href: "#form",
          act: "Share the form",
        },
      ],
      figures: [],
      payout: null,
      latest: [],
    },
    loading: {
      ...base,
      tasks: "loading",
      figures: "loading",
      payout: "loading",
      latest: "loading",
    },
    partial: { ...base, figures: "failed" },
    error: {
      ...base,
      tasks: "failed",
      figures: "failed",
      payout: "failed",
      latest: "failed",
    },
    long: {
      ...base,
      tasks: [
        {
          ...tasks[0]!,
          title:
            "Decide on 1,204 claims from the anniversary weekend and the open day",
          reason:
            "The oldest waits since 2 January, and the people who handed them in were promised an answer within ten working days.",
          amountCents: 128_499_050,
          late: "1,187 are late",
        },
        ...tasks.slice(1),
        {
          id: "period",
          kind: "decide",
          title: "Close August",
          reason: "Nothing blocks it.",
          href: "#periods/2026-08",
          act: "Close it",
        },
      ],
      figures: [
        {
          ...figures[0]!,
          cents: 984_120_015,
          before: { cents: 1_031_470_260, period: "this time last year" },
        },
        {
          ...figures[1]!,
          cents: -4_120_015,
          whole: 980_000_000,
          of: "More was spent than the €9,800,000 planned for 2026",
        },
      ],
      payout: {
        ...payout,
        claims: 312,
        cents: 98_450_075,
        checks: [
          { ok: true, label: "Every claim is approved" },
          {
            ok: false,
            label: "Three people have no IBAN",
            sub: "Maximiliane Ottilie Hohenfels-Wintersteiger, Oluwaseun Adebayo-Featherstonehaugh Brackwater and one more",
            fixHref: "#people?iban=missing",
            fixLabel: "Ask for the IBANs",
          },
          {
            ok: false,
            label: "The payout is over the account’s daily limit",
            sub: "€984,500.75 of €250,000.00",
            fixHref: "#payouts/split",
            fixLabel: "Split the payout",
          },
        ],
      },
      latest: [
        {
          ...latest[0]!,
          what: "Replacement glazing for the workshop skylight after the storm, including delivery, fitting and disposal of the broken panes",
          person: "Maximiliane Ottilie Hohenfels-Wintersteiger",
          amountCents: 8_499_000,
        },
        ...latest.slice(1),
      ],
    },
  };
}
