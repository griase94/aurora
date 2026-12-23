import { TOOLS, type Loan, type LoanStatus } from "$lib/loans";

const FIRST = [
  "Ada",
  "Bela",
  "Cleo",
  "Dario",
  "Edda",
  "Fritz",
  "Greta",
  "Hugo",
];
const LAST = [
  "Amsel",
  "Birke",
  "Clever",
  "Dorn",
  "Esche",
  "Falke",
  "Grube",
  "Hagen",
];
const STATUS: LoanStatus[] = ["open", "returned", "overdue", "returned"];

const pick = <T>(list: readonly T[], i: number): T =>
  list[i % list.length] as T;

/** Made-up loans, one every other day from the start of the year. */
const loans: Loan[] = Array.from({ length: 64 }, (_, i) => {
  const first = pick(FIRST, i);
  const last = pick(LAST, Math.floor(i / 8) + i);
  const due = new Date(Date.UTC(2026, 0, 2 + i * 2)).toISOString().slice(0, 10);
  return {
    id: `L-${1001 + i}`,
    borrower: `${first} ${last}`,
    email: `${first}.${last}@example.com`.toLowerCase(),
    tool: pick(TOOLS, i * 3),
    due,
    status: pick(STATUS, i),
    note: "",
  };
});

/** Every loan, the oldest due date first. */
export function allLoans(): Loan[] {
  return [...loans];
}

/** Stores a new loan and returns it. */
export function addLoan(input: Omit<Loan, "id" | "status">): Loan {
  const loan: Loan = {
    ...input,
    id: `L-${1001 + loans.length}`,
    status: "open",
  };
  loans.push(loan);
  return loan;
}
