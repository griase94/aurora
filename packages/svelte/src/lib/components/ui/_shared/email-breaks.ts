/**
 * The pieces of an e-mail address between which a line may break: after the
 * „@" and before each „.". Joined, they are the address.
 */
export function emailBreakParts(email: string): string[] {
  const parts: string[] = [];
  let current = "";
  for (const ch of email) {
    if (ch === "." && current) {
      parts.push(current);
      current = ch;
    } else {
      current += ch;
      if (ch === "@") {
        parts.push(current);
        current = "";
      }
    }
  }
  if (current) parts.push(current);
  return parts;
}
