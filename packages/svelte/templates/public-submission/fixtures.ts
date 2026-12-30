import type { ComponentProps } from "svelte";
import type PublicSubmission from "./PublicSubmission.svelte";
import type { ClaimValues } from "./PublicSubmission.svelte";

type Props = ComponentProps<typeof PublicSubmission>;

const claim: ClaimValues = {
  what: "Paint and brushes for the open day",
  amountCents: 4_860,
  date: "2026-09-12",
  name: "Noor Castellan",
  email: "noor.castellan@example.org",
  iban: "DE89370400440532013000",
};

/** A made-up file that says the size of a real one. */
const made = (
  name: string,
  type: string,
  size: number,
  content: BlobPart = "made up",
) =>
  Object.defineProperty(new File([content], name, { type }), "size", {
    value: size,
  });
/** A drawn receipt on a table, 150 px square: what a photo looks like in the field. */
const PICTURE =
  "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";
const photo = made(
  "receipt-hardware-store.jpg",
  "image/jpeg",
  1_840_000,
  Uint8Array.from(atob(PICTURE), (c) => c.charCodeAt(0)),
);
const scan = made("receipt-hardware-store.pdf", "application/pdf", 412_000);

/**
 * Props for every state the manifest lists. `demo.go` shows another state in
 * place, the way a form action's answer would: the Atlas has no server.
 */
export function states(demo: {
  go: (state: string) => void;
}): Record<string, Props> {
  const base: Props = {
    contact: "claims@mossandlantern.example",
    statusHref: (reference) => `/claims/${reference}`,
    onsubmit: (event) => {
      event.preventDefault();
      demo.go("submitted");
    },
  };
  return {
    default: base,
    filled: { ...base, values: claim, proof: photo },
    refused: {
      ...base,
      proof: scan,
      form: {
        ok: false,
        errors: {
          date: "This date is more than 90 days ago. Claims are paid for the last 90 days.",
          proof: "We could not read this file. Add a clear photo or a PDF.",
          iban: "We could not reach this account. Check the IBAN with your bank.",
        },
        values: { ...claim, date: "2026-05-02", consent: true },
      },
    },
    submitting: {
      ...base,
      values: { ...claim, consent: true },
      proof: photo,
      submitting: true,
    },
    offline: {
      ...base,
      values: { what: claim.what, amountCents: claim.amountCents },
      offline: true,
    },
    closed: {
      ...base,
      closed: {
        title: "Claims are paused until 1\u00a0October",
        description:
          "We are moving to a new bank account. From 1\u00a0October you can hand in claims again, also for what you pay in the meantime.",
      },
    },
    submitted: {
      ...base,
      form: {
        ok: true,
        reference: "CL-2026-0412",
        receivedAt: "2026-09-14T10:32:00+02:00",
        values: claim,
        proofName: photo.name,
      },
    },
    long: {
      ...base,
      values: {
        ...claim,
        what: "Replacement glazing for the workshop skylight after the storm, including delivery, fitting and disposal of the broken panes",
        amountCents: 1_284_990,
        name: "Maximiliane Ottilie von Hohenfels-Wintersteiger",
        email: "maximiliane.von.hohenfels-wintersteiger@example.org",
      },
      proof: made(
        "2026-09-12 invoice glazier workshop skylight replacement final version signed.pdf",
        "application/pdf",
        9_700_000,
      ),
    },
  };
}
