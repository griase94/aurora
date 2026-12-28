import type { ComponentProps } from "svelte";
import type ReviewQueue from "./ReviewQueue.svelte";
import type {
  LastDecision,
  QueueClaim,
  QueueRefusal,
  Tally,
} from "./ReviewQueue.svelte";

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

// The queue is the claims list's own on the same day: the 17 claims that wait, the oldest first. One has a purpose of
// its own, so that no two that stand side by side look like one claim handed in twice.
const waiting: [
  number: string,
  what: string,
  amountCents: number,
  person: string,
][] = [
  ["0360", "First-aid course for two helpers", 23_890, "Ikenna Brackwater"],
  ["0364", "Moss trays and potting soil", 7_380, "Zeynep Tallowmere"],
  ["0365", "Sound desk repair", 15_070, "Priyanka Marlstone"],
  ["0387", "Van hire for the stage platform", 18_200, "Leopold Ashgrove"],
  ["0390", "Hall hire for the autumn workshop", 21_870, "Tobiah Fenwright"],
  ["0391", "Train tickets to the regional meeting", 10_800, "Linh Harrowgate"],
  ["0401", "Display cases for the exhibition", 19_800, "Linh Harrowgate"],
  ["0402", "Moss trays and potting soil", 7_560, "Ikenna Brackwater"],
  ["0403", "Postage for the spring newsletter", 570, "Saoirse Vantongeren"],
  ["0404", "Coffee and tea for the volunteers", 4_630, "Ayumi Hollowell"],
  ["0405", "Train tickets to the regional meeting", 5_220, "Tobiah Fenwright"],
  ["0406", "Tablecloths and candle holders", 3_960, "Ikenna Brackwater"],
  [
    "0407",
    "Second-hand kiln for the pottery group",
    234_860,
    "Linh Harrowgate",
  ],
  ["0408", "Van hire for the stage platform", 23_270, "Priyanka Marlstone"],
  ["0409", "Printing of the exhibition guide", 6_680, "Linh Harrowgate"],
  ["0411", "Sound desk repair", 38_240, "Tobiah Fenwright"],
  ["0412", "Paint and brushes for the open day", 4_860, "Noor Castellan"],
];
const queue = waiting.map(([number, what, amountCents, person]) => ({
  reference: `CL-2026-${number}`,
  what,
  amountCents,
  person,
}));
const page = (reference: string) => `#${reference}`;

type Rest = Omit<
  QueueClaim,
  "reference" | "what" | "amountCents" | "claimant" | "href"
> & { iban: string };
/** The claim at a place in the queue, from 1, with everything the list does not say about it. */
function at(position: number, { iban, ...rest }: Rest): Partial<Props> {
  const { person, ...row } = queue[position - 1]!;
  return {
    claim: {
      ...row,
      ...rest,
      claimant: { name: person, iban },
      href: page(row.reference),
    },
    position,
    next: queue.slice(position, position + 4),
  };
}
/** The decision on the claim at a place in the queue. */
function said(position: number, kind: LastDecision["kind"]): LastDecision {
  const { reference, what } = queue[position - 1]!;
  return { reference, what, kind, href: page(reference) };
}

const course: Rest = {
  date: "2026-07-18",
  sentAt: "2026-07-23T07:55:00Z",
  category: "Training",
  note: "The course on 18 July, for Mateus and me.",
  iban: "GB82WEST12345698765432",
  receipt: {
    name: "first-aid-course.jpg",
    href: "#receipt",
    alt: "Receipt of Harbour First Aid, 18 July 2026: two places on the course 218.00, two handbooks 20.90, total 238.90 euros, paid by card",
    previewUrl: receipt(
      "HARBOUR FIRST AID",
      "9 Lifeboat Terrace",
      "18/07/2026 09:02",
      [
        ["Course, 2 places", "218.00"],
        ["Handbook x 2", "20.90"],
      ],
      "238.90",
    ),
  },
};

const soil: Rest = {
  date: "2026-07-27",
  sentAt: "2026-07-29T16:05:00Z",
  category: "Workshops",
  note: "For the children’s workshop in August. The trays go back into the store and can be used again.",
  iban: "BE68539007547034",
  receipt: {
    name: "moss-trays.jpg",
    href: "#receipt",
    alt: "Receipt of Fernway Garden Supply, 27 July 2026: six moss trays 41.40, two bags of potting soil 22.40, delivery 10.00, total 73.80 euros, paid by card",
    previewUrl: receipt(
      "FERNWAY GARDEN SUPPLY",
      "4 Foundry Yard",
      "27/07/2026 15:20",
      [
        ["Moss tray x 6", "41.40"],
        ["Potting soil 40 l x 2", "22.40"],
        ["Delivery", "10.00"],
      ],
      "73.80",
    ),
  },
};

const repair: Rest = {
  date: "2026-07-28",
  sentAt: "2026-07-30T09:40:00Z",
  category: "Equipment and repairs",
  note: "Two faders on the left side crackled. The desk is ten years old, so I asked for the smallest repair that lasts.",
  iban: "AT611904300234573201",
  receipt: {
    name: "sound-desk-repair.jpg",
    href: "#receipt",
    alt: "Receipt of Northlight Audio, 28 July 2026: finding the fault 65.00, two faders 37.20, labour 28.50, total 130.70 euros, paid by card",
    previewUrl: receipt(
      "NORTHLIGHT AUDIO",
      "17 Signal Street",
      "28/07/2026 11:05",
      [
        ["Finding the fault", "65.00"],
        ["Fader x 2", "37.20"],
        ["Labour 30 min", "28.50"],
      ],
      "130.70",
    ),
  },
  notices: [
    {
      title: "The receipt adds up to less",
      detail: "It says €130.70, the claim €150.70.",
    },
  ],
};

const tablecloths: Rest = {
  date: "2026-09-06",
  sentAt: "2026-09-09T17:20:00Z",
  category: "Events",
  note: "From the flea market by the river, for the long tables in the hall.",
  iban: "GB82WEST12345698765432",
  receipt: null,
};

const coffee: Rest = {
  date: "2026-09-05",
  sentAt: "2026-09-07T18:12:00Z",
  category: "Events",
  iban: "DE02120300000000202051",
  receipt: {
    name: "groceries.jpg",
    href: "#receipt",
    alt: "Receipt of Quayside Grocers, 5 September 2026: coffee 27.80, tea 9.90, oat milk 8.60, total 46.30 euros, paid by card",
    previewUrl: receipt(
      "QUAYSIDE GROCERS",
      "31 Harbour Row",
      "05/09/2026 09:14",
      [
        ["Coffee 1 kg x 2", "27.80"],
        ["Tea assorted", "9.90"],
        ["Oat milk x 4", "8.60"],
      ],
      "46.30",
    ),
  },
};

/** An approval of the claim at a place in the queue that came too late: somebody else was faster. */
function tooLate(position: number, message: string): QueueRefusal {
  const { reference, what } = queue[position - 1]!;
  return {
    ok: false,
    decision: "approve",
    reference,
    what,
    href: page(reference),
    message,
    stale: true,
  };
}

const none: Tally = { approved: 0, approvedCents: 0, returned: 0, later: 0 };
const eight: Tally = { ...none, approved: 8, approvedCents: 124_570 };

/**
 * Props for every state the manifest lists. `demo.go` shows another state in
 * place, the way a form action's answer would: the Atlas has no server.
 */
export function states(demo: {
  go: (state: string) => void;
}): Record<string, Props> {
  /** What was decided in `default`: the claim after it says so, as the route's answer would. */
  let taken: LastDecision["kind"] = "approved";
  const took = {
    approve: "approved",
    return: "returned",
    later: "later",
  } as const;
  const lasts = {
    approved: said(2, "approved"),
    returned: said(2, "returned"),
    later: said(2, "later"),
  };
  /** Where a decision goes on to, and where taking the last one back leads. */
  const decided =
    (on: string, back: string): Props["ondecide"] =>
    (kind, event) => {
      event.preventDefault();
      if (kind !== "undo") taken = took[kind];
      demo.go(kind === "undo" ? back : on);
    };
  const base: Props = {
    claim: null,
    position: 2,
    ...at(2, soil),
    total: queue.length,
    last: said(1, "approved"),
    tally: { ...none, approved: 1, approvedCents: 23_890 },
    laterHref: "#review?round=later",
    ondecide: decided("noticed", "first"),
    onretry: () => demo.go("default"),
  };
  const through: Props = {
    ...base,
    claim: null,
    position: queue.length,
    next: [],
    last: said(17, "approved"),
    ondecide: decided("done", "noticed"),
  };
  return {
    default: base,
    first: {
      ...base,
      ...at(1, course),
      last: null,
      tally: none,
      ondecide: decided("default", "first"),
    },
    noticed: {
      ...base,
      ...at(3, repair),
      get last() {
        return lasts[taken];
      },
      tally: { ...none, approved: 2, approvedCents: 31_270 },
      ondecide: decided("done", "default"),
    },
    "no-receipt": {
      ...base,
      ...at(12, tablecloths),
      last: said(11, "approved"),
      tally: { ...none, approved: 11, approvedCents: 134_990 },
      ondecide: decided("done", "default"),
    },
    returning: { ...base, returning: true },
    refused: {
      ...base,
      ...at(10, coffee),
      last: said(9, "returned"),
      tally: { ...eight, returned: 1 },
      form: tooLate(10, "Mateus Quillfeather approved it a moment ago."),
      ondecide: decided("done", "refused"),
    },
    overtaken: {
      ...base,
      ...at(10, coffee),
      last: said(8, "approved"),
      tally: eight,
      form: tooLate(9, "Mateus Quillfeather returned it a moment ago."),
      ondecide: decided("done", "default"),
    },
    done: {
      ...through,
      tally: { approved: 14, approvedCents: 404_090, returned: 3, later: 0 },
    },
    // Without the kiln and the hall hire: those two were left for later.
    "done-later": {
      ...through,
      tally: { approved: 12, approvedCents: 147_360, returned: 3, later: 2 },
    },
    empty: {
      ...through,
      position: 0,
      total: 0,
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
      next: queue.slice(15),
      last: {
        reference: "CL-2026-1391",
        what: "Tents, tables, lights and the generator for the anniversary weekend on the meadow behind the workshop",
        kind: "later",
        href: "#CL-2026-1391",
      },
      claim: {
        reference: "CL-2026-1392",
        what: "Replacement glazing for the workshop skylight after the storm, including delivery, fitting and disposal of the broken panes",
        amountCents: 128_499_000,
        date: "2026-09-10",
        sentAt: "2026-09-12T08:20:00Z",
        category: "Equipment and repairs",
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
              "From €1,000.00 on, a claim needs a second approval. It is asked for as soon as you approve.",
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
