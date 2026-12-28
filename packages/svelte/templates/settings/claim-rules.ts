/** The rules this screen shows and changes: what the route loads, and what each save is about. */
export type ClaimRules = {
  /** A claim without a receipt is not taken; while this is off, it has to say why. */
  receiptRequired: boolean;
  /** The claimant picks a category; while this is off, whoever approves adds it. */
  categoryRequired: boolean;
  /** Days between the expense and the claim; `null` takes a claim however old it is. */
  latestAfterDays: number | null;
  /** Integer minor units (cents) from which on two people approve; `null`: one is always enough. */
  secondApprovalFromCents: number | null;
  payoutDay: "weekly" | "fortnightly" | "monthly";
  /** An email to the claimant when a claim is approved, returned or paid. */
  tellClaimant: boolean;
  /** Whether the public form takes claims. */
  formOpen: boolean;
};

export type Rule = keyof ClaimRules;
/** The rules that are on or off, and save the moment they change. */
export type SwitchRule = {
  [R in Rule]: ClaimRules[R] extends boolean ? R : never;
}[Rule];
/** The rules with a value of their own, changed in a dialog. */
export type ValueRule = Exclude<Rule, SwitchRule>;

/**
 * A save that did not go through: which rule, why, in words, and the value as it was posted (an amount in cents), so nobody
 * types it again. `fix`: the place where what stood in the way is put right.
 */
export type RuleRefusal = {
  ok: false;
  rule: Rule;
  message: string;
  value?: string;
  fix?: { label: string; href: string };
};

/** The choices of the rules with a value. A label is also what the page shows as the value. */
export const TIME_TO_CLAIM: { value: string; label: string }[] = [
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
  { value: "180", label: "180 days" },
  { value: "none", label: "No limit" },
];
export const PAYOUT_DAY: {
  value: ClaimRules["payoutDay"];
  label: string;
  description: string;
}[] = [
  {
    value: "weekly",
    label: "Every Friday",
    description: "Nobody waits longer than a week.",
  },
  {
    value: "fortnightly",
    label: "Every second Friday",
    description: "Fewer transfers, and time to ask back.",
  },
  {
    value: "monthly",
    label: "The last Friday of the month",
    description: "One payout a month, with the books.",
  },
];
/** One is never enough from an amount on, which the reader types under the second choice. */
export const SECOND_APPROVAL: { value: string; label: string }[] = [
  { value: "none", label: "Never, one is enough" },
  { value: "amount", label: "From a certain amount" },
];
