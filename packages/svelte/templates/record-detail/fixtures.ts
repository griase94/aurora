import type { ComponentProps } from "svelte";
import type RecordDetail from "./RecordDetail.svelte";
import type { ClaimRecord } from "./RecordDetail.svelte";

type Props = ComponentProps<typeof RecordDetail>;

const INK = "#2b2b2b";
/** A receipt, drawn: no photo has to ship. */
function drawn(height: number, body: string, alt: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="${height}" viewBox="0 0 360 ${height}" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="16" fill="${INK}"><path fill="#fbfaf6" d="M0 0h360v${height}H0z"/>${body}</svg>`;
  return {
    url: `data:image/svg+xml,${encodeURIComponent(svg)}`,
    width: 360,
    height,
    alt,
  };
}
const row = (y: number, what: string, price: string) =>
  `<text x="32" y="${y}">${what}</text><text x="328" y="${y}" text-anchor="end">${price}</text>`;
const middle = (y: number, text: string) =>
  `<text x="180" y="${y}" text-anchor="middle" fill="#6b6b6b">${text}</text>`;
const rule = (y: number) =>
  `<path stroke="#b9b6ad" stroke-dasharray="6 5" d="M32 ${y}h296"/>`;
const strong = (text: string) =>
  `<g font-size="20" font-weight="700">${text}</g>`;
const shop = (name: string) =>
  `<text x="180" y="56" text-anchor="middle">${name}</text>`;

/** `cut` is the photo that ends above the total. */
function photo(cut = false) {
  return drawn(
    cut ? 236 : 372,
    `${strong(shop("HOLLIS HARDWARE") + row(280, "TOTAL EUR", "48.60"))}${middle(84, "12 Mill Lane")}${middle(108, "12/09/2026 10:42")}${rule(136)}${row(172, "Wall paint 2.5 l x 2", "33.80")}${row(204, "Brush set", "14.80")}${rule(242)}${middle(328, "Paid by card")}`,
    cut
      ? "Receipt of Hollis Hardware, 12 September 2026: two tins of wall paint 33.80, a brush set 14.80. The photo ends above the total."
      : "Receipt of Hollis Hardware, 12 September 2026: two tins of wall paint 33.80, a brush set 14.80, total 48.60 euros, paid by card",
  );
}

/** A till roll far taller than wide: the page shows it whole and small, the file large. */
function roll() {
  const items: [what: string, price: string][] = [
    ["Projector lamp", "11,890.00"],
    ["Extension lead 5 m", "24.90"],
    ["Extension lead 10 m", "38.50"],
    ["HDMI cable 10 m", "64.00"],
    ["Lamp housing", "212.40"],
    ["Air filter", "31.80"],
    ["Mounting plate", "44.07"],
    ["Courier, insured", "40.00"],
  ];
  const lines = items.map(([what, price], i) => row(180 + i * 64, what, price));
  return drawn(
    960,
    `${strong(shop("AUDIO VISUAL SUPPLIES") + row(780, "TOTAL EUR", "12,345.67"))}${middle(84, "Unit 7, Ferry Wharf")}${middle(108, "10/09/2026 16:05")}${rule(136)}${lines.join("")}${rule(730)}${middle(850, "Paid by card")}${middle(882, "Order 77120394")}`,
    "Receipt of Audio Visual Supplies, 10 September 2026: a projector lamp, two extension leads, an HDMI cable and parts, total 12,345.67 euros, paid by card",
  );
}

const claim: ClaimRecord = {
  reference: "CL-2026-0412",
  status: "new",
  what: "Paint and brushes for the open day",
  amountCents: 4_860,
  date: "2026-09-12",
  category: "Events",
  note: "Two tins of wall paint and a set of brushes for the hall. The old ones did not survive last year.",
  claimant: {
    name: "Noor Castellan",
    email: "noor.castellan@example.org",
    iban: "DE89370400440532013000",
  },
  receipt: {
    name: "receipt-hardware-store.jpg",
    bytes: 1_840_000,
    href: "#receipt",
    preview: photo(),
  },
  history: [
    { at: "2026-09-14T08:32:00Z", kind: "submitted", by: "Noor Castellan" },
  ],
};

/** The same claim with a photo that says too little: what a return is for. */
const unclear: ClaimRecord = {
  ...claim,
  receipt: { ...claim.receipt!, preview: photo(true) },
};

const returned: ClaimRecord = {
  ...unclear,
  status: "returned",
  history: [
    ...claim.history,
    {
      at: "2026-09-14T09:05:00Z",
      kind: "returned",
      by: "Imani Rookwood",
      note: "The photo cuts off the total. Could you take it again with the whole receipt in the frame?",
    },
  ],
};

const approved: ClaimRecord = {
  ...claim,
  status: "approved",
  payoutOn: "2026-09-18",
  history: [
    ...returned.history,
    {
      at: "2026-09-14T09:48:00Z",
      kind: "resubmitted",
      by: "Noor Castellan",
      note: "New photo attached.",
    },
    { at: "2026-09-14T11:20:00Z", kind: "approved", by: "Imani Rookwood" },
  ],
};

const noReceipt: ClaimRecord = {
  ...claim,
  reference: "CL-2026-0413",
  what: "Parking at the regional meeting",
  amountCents: 1_200,
  date: "2026-09-11",
  category: "Travel",
  note: "The machine took coins only and printed nothing. The meeting’s invitation shows the place and the day.",
  receipt: null,
  history: [
    { at: "2026-09-14T09:40:00Z", kind: "submitted", by: "Noor Castellan" },
  ],
};

// An older claim: today is 14 September in every fixture, and a paid claim lies behind it.
const paid: ClaimRecord = {
  reference: "CL-2026-0397",
  status: "paid",
  what: "Lantern paper and wire",
  amountCents: 3_140,
  date: "2026-08-29",
  category: "Workshops",
  claimant: {
    name: "Tobiah Fenwright",
    email: "tobiah.fenwright@example.org",
    iban: "NL91ABNA0417164300",
  },
  receipt: { name: "craft-shop-receipt.pdf", bytes: 212_000, href: "#receipt" },
  payoutOn: "2026-09-08",
  history: [
    { at: "2026-09-01T17:20:00Z", kind: "submitted", by: "Tobiah Fenwright" },
    { at: "2026-09-02T08:05:00Z", kind: "approved", by: "Imani Rookwood" },
    { at: "2026-09-08T05:00:00Z", kind: "paid", by: "Bank run" },
  ],
};

const long: ClaimRecord = {
  ...returned,
  status: "checking",
  reference: "CL-2026-0398",
  what: "Replacement projector lamp, two extension leads and a ten-metre HDMI cable for the members’ evening in the old workshop",
  amountCents: 1_234_567,
  date: "2026-09-10",
  category: "Equipment and repairs",
  note: "The lamp failed during the rehearsal on Thursday. I ordered the same model again because the mount only fits this one, and added the leads and the cable while I was at it, since the old ones were taped together in three places and nobody trusted them any more.",
  claimant: {
    name: "Maximiliane Oluwaseun-Fitzgerald",
    email: "maximiliane.oluwaseun-fitzgerald@members.mossandlantern.example",
    iban: "GB33BUKB20201555555555",
  },
  receipt: {
    name: "2026-09-10_receipt_audio-visual-supplies_order-77120394_projector-lamp.jpg",
    bytes: 4_120_000,
    href: "#receipt",
    preview: roll(),
  },
  history: [
    {
      at: "2026-09-10T18:20:00Z",
      kind: "submitted",
      by: "Maximiliane Oluwaseun-Fitzgerald",
    },
    {
      at: "2026-09-11T09:05:00Z",
      kind: "returned",
      by: "Imani Rookwood",
      note: "The invoice is made out to you privately. Please ask the shop for one in the organisation’s name, or add a line saying why that was not possible.",
    },
    {
      at: "2026-09-12T11:31:00Z",
      kind: "resubmitted",
      by: "Maximiliane Oluwaseun-Fitzgerald",
      note: "The shop only issues invoices to the card holder. I have added their written confirmation as a second page.",
    },
  ],
};

/**
 * Props for every state the manifest lists. `demo.go` shows another state in
 * place, the way a form action's answer would: the Atlas has no server.
 */
export function states(demo: {
  go: (state: string) => void;
}): Record<string, Props> {
  const go = (state: string) => (event: SubmitEvent) => {
    event.preventDefault();
    demo.go(state);
  };
  const base: Props = {
    onapprove: go("approved"),
    onreturn: go("returned"),
    onreopen: go("default"),
  };
  return {
    default: { ...base, claim },
    returning: { ...base, claim: unclear, returning: true },
    "return-refused": {
      ...base,
      claim: unclear,
      returning: true,
      form: {
        ok: false,
        message:
          "The email to Noor could not be sent, so the claim was not returned. Try again in a moment.",
        reason:
          "The photo cuts off the total. Could you take it again with the whole receipt in the frame?",
      },
    },
    "no-receipt": { ...base, claim: noReceipt },
    refused: {
      ...base,
      claim,
      form: {
        ok: false,
        stale: true,
        message: "Someone else approved this claim a moment ago.",
      },
      onretry: () => demo.go("approved"),
    },
    approved: { ...base, claim: approved },
    returned: { ...base, claim: returned },
    paid: { ...base, claim: paid },
    loading: { ...base, loading: true },
    missing: { ...base },
    error: {
      ...base,
      problem: {
        title: "The claim did not load",
        description: "The connection dropped.",
      },
      onretry: () => demo.go("default"),
    },
    long: { ...base, claim: long },
  };
}
