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

/** A made-up file with the size of a real one, without its bytes. */
const made = (name: string, type: string, size: number) =>
  Object.defineProperty(new File(["made up"], name, { type }), "size", {
    value: size,
  });
const receipt = made(
  "receipt-hardware-store.pdf",
  "application/pdf",
  1_840_000,
);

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
    filled: { ...base, values: claim, proof: receipt },
    refused: {
      ...base,
      proof: receipt,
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
      proof: receipt,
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
        proofName: receipt.name,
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
