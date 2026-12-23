export type LoanStatus = "open" | "overdue" | "returned";

export interface Loan {
  id: string;
  borrower: string;
  email: string;
  tool: string;
  /** ISO date, `2026-03-14`. */
  due: string;
  status: LoanStatus;
  note: string;
}

export const TOOLS = [
  "Belt sander",
  "Cordless drill",
  "Extension ladder",
  "Hedge trimmer",
  "Jigsaw",
  "Pressure washer",
  "Tile cutter",
  "Wheelbarrow",
] as const;
