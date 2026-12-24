import type { ComponentProps } from "svelte";
import type ReviewQueue from "./ReviewQueue.svelte";
import type { LastDecision, QueueClaim, Tally } from "./ReviewQueue.svelte";

type Props = ComponentProps<typeof ReviewQueue>;

/** A drawn receipt: no photo has to ship, and the words can be read at any size. */
function receipt(
  shop: string,
  street: string,
  when: string,
  lines: [what: string, price: string][],
  total: string,
) {
  const foot = 178 + lines.length * 30;
  const line = (y: number, what: string, price: string) =>
    `<text x="32" y="${y}">${what}</text><text x="328" y="${y}" text-anchor="end">${price}</text>`;
  const middle = (y: number, text: string) =>
    `<text x="180" y="${y}" text-anchor="middle" fill="#6b6b6b">${text}</text>`;
  const rule = (y: number) =>
    `<path stroke="#b9b6ad" stroke-dasharray="6 5" d="M32 ${y}h296"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="${foot + 130}" viewBox="0 0 360 ${foot + 130}" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="16" fill="#2b2b2b"><path fill="#fbfaf6" d="M0 0h360v${foot + 130}H0z"/><g font-size="20" font-weight="700"><text x="180" y="56" text-anchor="middle">${shop}</text>${line(foot + 38, "TOTAL EUR", total)}</g>${middle(84, street)}${middle(108, when)}${rule(136)}${lines.map(([what, price], i) => line(170 + i * 30, what, price)).join("")}${rule(foot)}${middle(foot + 92, "Paid by card")}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

// The queue is the claims list's own on the same day: the 17 claims that wait, the oldest first.
const claim: QueueClaim = {
  reference: "CL-2026-0365",
  what: "Sound desk repair",
  amountCents: 15_070,
  date: "2026-07-28",
  sentAt: "2026-07-30T16:05:00Z",
  category: "Equipment and repairs",
  note: "Two faders on the left side crackled. The desk is ten years old, so I asked for the smallest repair that lasts.",
  claimant: { name: "Priyanka Marlstone", iban: "DE89370400440532013000" },
  receipt: {
    name: "sound-desk-repair.jpg",
    href: "#receipt",
    alt: "Receipt of Northlight Audio, 28 July 2026: finding the fault 65.00, two faders 37.20, labour 48.50, total 150.70 euros, paid by card",
    previewUrl: receipt(
      "NORTHLIGHT AUDIO",
      "4 Foundry Yard",
      "28/07/2026 15:20",
      [
        ["Finding the fault", "65.00"],
        ["Fader x 2", "37.20"],
        ["Labour 45 min", "48.50"],
      ],
      "150.70",
    ),
  },
  href: "#CL-2026-0365",
};

const postage: QueueClaim = {
  reference: "CL-2026-0403",
  what: "Postage for the spring newsletter",
  amountCents: 570,
  date: "2026-09-04",
  sentAt: "2026-09-06T09:40:00Z",
  category: "Communication",
  note: "Six stamps from the machine at the station. It prints no receipt.",
  claimant: { name: "Saoirse Vantongeren", iban: "NL91ABNA0417164300" },
  receipt: null,
  href: "#CL-2026-0403",
};

const coffee: QueueClaim = {
  reference: "CL-2026-0404",
  what: "Coffee and tea for the volunteers",
  amountCents: 4_630,
  date: "2026-09-05",
  sentAt: "2026-09-07T18:12:00Z",
  category: "Events",
  claimant: { name: "Ayumi Hollowell", iban: "FR1420041010050500013M02606" },
  receipt: {
    name: "groceries.jpg",
    href: "#receipt",
    alt: "Receipt of Quayside Grocers, 5 September 2026: coffee 27.80, tea 9.90, milk 5.90, total 43.60 euros, paid by card",
    previewUrl: receipt(
      "QUAYSIDE GROCERS",
      "31 Harbour Row",
      "05/09/2026 09:14",
      [
        ["Coffee 1 kg x 2", "27.80"],
        ["Tea assorted", "9.90"],
        ["Oat milk x 3", "5.90"],
      ],
      "43.60",
    ),
  },
  notices: [
    {
      title: "The receipt adds up to less",
      detail: "It says €43.60, the claim €46.30.",
    },
  ],
  href: "#CL-2026-0404",
};

const next: Props["next"] = [
  {
    reference: "CL-2026-0387",
    what: "Van hire for the stage platform",
    amountCents: 18_200,
    person: "Leopold Ashgrove",
    href: "#CL-2026-0387",
  },
  {
    reference: "CL-2026-0391",
    what: "Train tickets to the regional meeting",
    amountCents: 10_800,
    person: "Linh Harrowgate",
    href: "#CL-2026-0391",
  },
  {
    reference: "CL-2026-0390",
    what: "Hall hire for the autumn workshop",
    amountCents: 21_870,
    person: "Tobiah Fenwright",
    href: "#CL-2026-0390",
  },
  {
    reference: "CL-2026-0402",
    what: "Moss trays and potting soil",
    amountCents: 7_560,
    person: "Ikenna Brackwater",
    href: "#CL-2026-0402",
  },
];

const none: Tally = { approved: 0, approvedCents: 0, returned: 0, later: 0 };

/**
 * Props for every state the manifest lists. `demo.go` shows another state in
 * place, the way a form action's answer would: the Atlas has no server.
 */
export function states(demo: {
  go: (state: string) => void;
}): Record<string, Props> {
  /** Where a decision goes on to, and where taking the last one back leads. */
  const decided =
    (on: string, back: string): Props["ondecide"] =>
    (kind, event) => {
      event.preventDefault();
      demo.go(kind === "undo" ? back : on);
    };
  const base: Props = {
    claim,
    position: 3,
    total: 17,
    next,
    last: {
      reference: "CL-2026-0364",
      what: "Toner and paper for the office",
      kind: "approved",
      href: "#CL-2026-0364",
    },
    tally: { approved: 2, approvedCents: 31_270, returned: 0, later: 0 },
    laterHref: "#review?round=later",
    ondecide: decided("noticed", "first"),
    onretry: () => demo.go("default"),
  };
  const last: LastDecision = {
    reference: "CL-2026-0412",
    what: "Paint and brushes for the open day",
    kind: "approved",
    href: "#CL-2026-0412",
  };
  return {
    default: base,
    first: {
      ...base,
      claim: {
        ...claim,
        reference: "CL-2026-0360",
        what: "First-aid course for two helpers",
        amountCents: 23_890,
        date: "2026-07-18",
        sentAt: "2026-07-23T07:55:00Z",
        category: "Training",
        note: "The course on 18 July, for Mateus and me. The certificate is the second page.",
        claimant: { name: "Ikenna Brackwater", iban: "GB33BUKB20201555555555" },
        receipt: { name: "first-aid-course-invoice.pdf", href: "#receipt" },
        href: "#CL-2026-0360",
      },
      position: 1,
      last: null,
      tally: none,
      ondecide: decided("default", "first"),
    },
    "no-receipt": {
      ...base,
      claim: postage,
      position: 9,
      last: {
        reference: "CL-2026-0401",
        what: "Van hire for the stage platform",
        kind: "approved",
        href: "#CL-2026-0401",
      },
    },
    noticed: {
      ...base,
      claim: coffee,
      position: 10,
      last: {
        reference: postage.reference,
        what: postage.what,
        kind: "returned",
        to: "Saoirse",
        href: postage.href,
      },
      ondecide: decided("done", "no-receipt"),
    },
    returning: { ...base, returning: true },
    refused: {
      ...base,
      form: {
        ok: false,
        stale: true,
        message: "Mateus Quillfeather approved it a moment ago.",
      },
    },
    done: {
      ...base,
      claim: null,
      position: 17,
      next: [],
      last,
      ondecide: decided("done", "noticed"),
      tally: { approved: 14, approvedCents: 404_090, returned: 3, later: 0 },
    },
    "done-later": {
      ...base,
      claim: null,
      position: 17,
      next: [],
      last,
      ondecide: decided("done", "noticed"),
      tally: { approved: 12, approvedCents: 147_360, returned: 3, later: 2 },
    },
    empty: {
      ...base,
      claim: null,
      position: 0,
      total: 0,
      next: [],
      last: null,
      tally: none,
    },
    loading: { ...base, claim: null, loading: true },
    error: {
      ...base,
      claim: null,
      problem: {
        title: "The queue did not load",
        description:
          "The connection dropped. What you decided before is saved.",
      },
    },
    long: {
      ...base,
      position: 1_187,
      total: 1_204,
      last: {
        reference: "CL-2026-1391",
        what: "Tents, tables, lights and the generator for the anniversary weekend on the meadow behind the workshop",
        kind: "later",
        href: "#CL-2026-1391",
      },
      claim: {
        ...claim,
        reference: "CL-2026-1392",
        what: "Replacement glazing for the workshop skylight after the storm, including delivery, fitting and disposal of the broken panes",
        amountCents: 128_499_000,
        claimant: {
          name: "Maximiliane Ottilie Hohenfels-Wintersteiger",
          iban: "GB33BUKB20201555555555",
        },
        note: "The glazier came twice, because the first pane did not fit. Both visits are on one invoice, and the second page has the photographs the insurer asked for.",
        receipt: {
          name: "2026-09-10_invoice_harbour-glass-and-frames_order-77120394_skylight.pdf",
          href: "#receipt",
        },
        notices: [
          {
            title: "Two people have to approve this amount",
            detail:
              "From €1,000,000.00 on, a claim needs a second approval. It is asked for as soon as you approve.",
          },
          {
            title: "The invoice names a different organisation",
            detail: "It is made out to Moss & Lantern Workshops Ltd.",
            href: "#organisation",
            linkLabel: "See our addresses",
          },
        ],
        href: "#CL-2026-1392",
      },
    },
  };
}
