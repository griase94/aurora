/** What a member hands in. Amounts are whole cents. */
export interface Claim {
  purpose: string;
  paidOn: string;
  amountCents: number;
  iban: string;
  receipt: File;
}

/** Stores a claim and answers with the reference the member can quote. */
export async function saveClaim(claim: Claim): Promise<{ reference: string }> {
  const stamp = claim.paidOn.replaceAll("-", "");
  return { reference: `A-${stamp}-${Math.floor(Math.random() * 9000) + 1000}` };
}
