/**
 * Turn the names inside a whole sentence into chips, without splitting the
 * sentence in the message pack.
 *
 * „Neue PLZ – Berlin übernehmen?" stays ONE string per language (word order
 * is the pack's business), and the component finds „Berlin" in it and draws
 * it as the button. Names are matched in order, each once, left to right; a
 * name the sentence does not contain is simply not a chip.
 */
export type SentencePart = { text: string } | { name: string };

export function sentenceParts(
  sentence: string,
  names: readonly string[],
): SentencePart[] {
  const parts: SentencePart[] = [];
  let rest = sentence;
  for (const name of names) {
    if (!name) continue;
    const at = rest.indexOf(name);
    if (at < 0) continue;
    if (at > 0) parts.push({ text: rest.slice(0, at) });
    parts.push({ name });
    rest = rest.slice(at + name.length);
  }
  if (rest) parts.push({ text: rest });
  return parts;
}
