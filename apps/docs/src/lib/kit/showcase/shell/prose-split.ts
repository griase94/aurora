// The code-shaped runs inside a chrome sentence: `--tokens`, `file.css:NNN`
// and other file names, Tailwind classes (rounded-nested, text-meta,
// bg-primary-strong/85), attributes (data-density="compact"), the kit's
// format functions (formatMoney), code points (U+202F), attribute selectors
// ([data-theme="aurora"][data-brand="yours"]) and the .dark class. Prose.svelte
// sets them as code that never breaks at its hyphens ("-- / ease-exit",
// "data- / density", "text- / title"). Tested in
// tests/unit/atlas-prose.test.ts.
const CODE = new RegExp(
  [
    String.raw`(?<![\w-])--[a-z0-9][a-z0-9-]*[a-z0-9]`,
    String.raw`[\w-]+\.(?:css|ts|svelte|json)(?::\d+)?`,
    String.raw`(?<![\w-])(?:rounded|text|bg|shadow|outline|ring|data|aria)-(?:\[[^\]\s]+\]|[a-z0-9](?:[\w/.-]*[a-z0-9])?(?:="[^"]*")?)`,
    // The @theme block (plain text beside its code-set neighbours on Adopt).
    String.raw`@theme(?: inline)?\b`,
    String.raw`\bformat[A-Z]\w*\b`,
    String.raw`\bU\+[0-9A-F]{4,5}\b`,
    String.raw`(?:\[[\w-]+(?:="[^"]*")?\])+`,
    String.raw`(?<![\w.])\.dark\b`,
  ].join("|"),
  "g",
);

/**
 * Split a sentence into [plain, code, plain, code, …]: odd entries are code.
 * A `backticked` run is code as written (Adopt showed the backticks of "`@aurora/svelte/<entry>`" as text); the rest is searched for code-shaped
 * runs.
 */
export function proseParts(text: string): string[] {
  const out: string[] = [];
  const plain = (s: string) => {
    if (out.length % 2 === 1) out[out.length - 1] += s;
    else out.push(s);
  };
  const code = (s: string) => {
    if (out.length % 2 === 0) out.push("");
    out.push(s);
  };
  text.split(/`([^`\n]+)`/).forEach((seg, i) => {
    if (i % 2) return code(seg);
    seg
      .split(new RegExp(`(${CODE.source})`, "g"))
      .forEach((part, k) => (k % 2 ? code(part) : plain(part)));
  });
  if (out.length % 2 === 0) out.push("");
  return out;
}

/** One run of a sentence: plain text, or a code run with the punctuation it binds. */
export type Run =
  | { code: false; text: string }
  | { code: true; text: string; before: string; after: string };

/**
 * Bind punctuation to the code run it touches, so a line never starts with
 * „, with a .dark twin“ or ends on a lone „(“, and trim the spaces a
 * split leaves inside a code run. `parts` alternates plain and code, as
 * proseParts and a backtick split return it.
 */
export function glue(parts: string[]): Run[] {
  const out: Run[] = [];
  const texts = parts.map((p, i) => (i % 2 ? p.trim() : p));
  for (let i = 0; i < texts.length; i += 1) {
    if (i % 2 === 0) continue;
    const prev = texts[i - 1] ?? "";
    const next = texts[i + 1] ?? "";
    const open = /[([„"«‚]+$/.exec(prev)?.[0] ?? "";
    const close = /^[.,;:!?)\]“"»‘’']+/.exec(next)?.[0] ?? "";
    texts[i - 1] = prev.slice(0, prev.length - open.length);
    texts[i + 1] = next.slice(close.length);
    (texts as (string | Run)[])[i] = {
      code: true,
      text: texts[i]!,
      before: open,
      after: close,
    };
  }
  for (const t of texts as (string | Run)[]) {
    if (typeof t !== "string") out.push(t);
    else if (t) out.push({ code: false, text: t });
  }
  return out;
}
