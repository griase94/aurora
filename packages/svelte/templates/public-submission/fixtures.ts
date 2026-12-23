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

const receipt = { name: "receipt-hardware-store.jpg", size: 1_840_000 };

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
          iban: "This IBAN belongs to a savings account. Give a current account.",
        },
        values: { ...claim, date: "2026-05-02" },
      },
    },
    submitting: { ...base, values: claim, proof: receipt, submitting: true },
    offline: {
      ...base,
      values: { what: claim.what, amountCents: claim.amountCents },
      offline: true,
    },
    closed: {
      ...base,
      closed: {
        title: "Claims for 2025 are closed",
        description:
          "The books for 2025 were closed on 31 March. For an older receipt, write to claims@mossandlantern.example.",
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
        email: "maximiliane.von.hohenfels-wintersteiger@mossandlantern.example",
      },
      proof: {
        name: "2026-09-12 invoice glazier workshop skylight replacement final version signed.pdf",
        size: 9_700_000,
      },
    },
  };
}
