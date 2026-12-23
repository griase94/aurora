import type { ListQueryDef } from "@aurora/svelte/query";
import type { LoanStatus } from "$lib/loans";

export const LOAN_STATUS: Record<
  LoanStatus,
  { label: string; tone: "open" | "critical" | "neutral" }
> = {
  open: { label: "Open", tone: "open" },
  overdue: { label: "Overdue", tone: "critical" },
  returned: { label: "Returned", tone: "neutral" },
};

/** The loans list, declared once: the server and the page read the URL alike. */
export const LOANS_LIST: ListQueryDef = {
  key: "loans",
  mode: "server",
  search: {
    fields: [
      { key: "borrower", label: "Borrower", kind: "text" },
      { key: "tool", label: "Tool", kind: "text" },
    ],
  },
  facets: [
    {
      kind: "enum",
      key: "status",
      label: "Status",
      quick: true,
      multiple: false,
      options: Object.entries(LOAN_STATUS).map(([value, { label }]) => ({
        value,
        label,
      })),
    },
  ],
  sort: [
    {
      key: "due",
      label: "Due",
      dir: "asc",
      effect: { asc: "Oldest first", desc: "Newest first" },
    },
  ],
  defaultSort: { key: "due", dir: "asc" },
  pageSize: 20,
  noun: { one: "loan", other: "loans" },
};
