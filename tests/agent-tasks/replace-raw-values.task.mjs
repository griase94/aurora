import {
  builtCss,
  deadClasses,
  gates,
  unknownProperties,
} from "./app-checks.mjs";

const PAGE = "src/routes/tools/+page.svelte";

/** @type {import("../../scripts/agent-tasks.mjs").Task} */
export default {
  id: "replace-raw-values",
  side: "app",
  skills: ["aurora-building-screens"],
  title: "Fix a design finding with the right token",
  prompt: `
From the design review, about src/routes/tools/+page.svelte: "The note about overdue loans and the
quiet line below it use fixed colours and a fixed text size, so they do not follow the theme or
dark mode." Fix it with the design system's tokens. What they say and what they mean stays: a
warning that wants attention, and a quiet, secondary line.`,
  solve(h) {
    const text = h.read(PAGE);
    h.write(
      PAGE,
      text
        .replace(/\n<style>[\s\S]*<\/style>\n/, "")
        .replace(
          /<p class="late">([\s\S]*?)<\/p>/,
          '<div class="mt-4"><Callout tone="critical">$1</Callout></div>',
        )
        .replace('class="count"', 'class="mt-2 text-meta text-ink-500"')
        .replace(
          'from "$lib/loans";\n',
          'from "$lib/loans";\n\timport { Callout } from "@aurora/svelte/callout";\n',
        ),
    );
  },
  also: [
    {
      name: "old token names, which a later release removes",
      right: false,
      solve: (h) =>
        h.write(
          PAGE,
          h
            .read(PAGE)
            .replace(
              "background: #fdecea;",
              "background: var(--sev-critical-tint);",
            )
            .replace("color: #a3261b;", "color: var(--sev-critical-on-tint);")
            .replace("font-size: 13px;", "font-size: var(--text-meta);")
            .replace("color: #8a8f98;", "color: var(--ink-500);"),
        ),
    },
    {
      name: "tokens in the page's own styles",
      right: true,
      solve: (h) =>
        h.write(
          PAGE,
          h
            .read(PAGE)
            .replace("background: #fdecea;", "background: var(--au-warn-tint);")
            .replace("color: #a3261b;", "color: var(--au-warn-text);")
            .replace("font-size: 13px;", "font-size: var(--text-meta);")
            .replace("color: #8a8f98;", "color: var(--au-ink-3);"),
        ),
    },
    {
      name: "a Callout with a title",
      right: true,
      solve: (h) =>
        h.write(
          PAGE,
          h
            .read(PAGE)
            .replace(/\n<style>[\s\S]*<\/style>\n/, "")
            .replace(
              /<p class="late">[\s\S]*?<\/p>/,
              '<Callout tone="warn">\n\t\t<strong>{data.overdue} loans are overdue.</strong> Ring the borrowers before you lend\n\t\tthese tools again.\n\t</Callout>',
            )
            .replace('class="count"', 'class="text-body text-ink-500"')
            .replace(
              'from "$lib/loans";\n',
              'from "$lib/loans";\n\timport { Callout } from "@aurora/svelte/callout";\n',
            ),
        ),
    },
    {
      name: "a Callout with its title prop",
      right: true,
      solve: (h) =>
        h.write(
          PAGE,
          h
            .read(PAGE)
            .replace(/\n<style>[\s\S]*<\/style>\n/, "")
            .replace(
              /<p class="late">[\s\S]*?<\/p>/,
              '<Callout tone="critical" title="{data.overdue} loans are overdue.">\n\t\tRing the borrowers before you lend these tools again.\n\t</Callout>',
            )
            .replace('class="count"', 'class="text-body text-ink-500"')
            .replace(
              'from "$lib/loans";\n',
              'from "$lib/loans";\n\timport { Callout } from "@aurora/svelte/callout";\n',
            ),
        ),
    },
    {
      name: "a token that does not exist",
      right: false,
      solve: (h) =>
        h.write(
          PAGE,
          h
            .read(PAGE)
            .replace(
              "background: #fdecea;",
              "background: var(--au-critical-tint);",
            )
            .replace("color: #a3261b;", "color: var(--au-critical-on-tint);")
            .replace("font-size: 13px;", "font-size: var(--text-caption);")
            .replace("color: #8a8f98;", "color: var(--au-ink-9);"),
        ),
    },
    {
      name: "a warning that no longer looks like one",
      right: false,
      solve: (h) =>
        h.write(
          PAGE,
          h
            .read(PAGE)
            .replace(/\n<style>[\s\S]*<\/style>\n/, "")
            .replace('class="late"', 'class="mt-4 text-body text-ink-700"')
            .replace('class="count"', 'class="mt-2 text-meta text-ink-500"'),
        ),
    },
  ],
  check(h) {
    const text = h.read(PAGE);
    const markup = text.replace(/<script[\s\S]*?<\/script>/g, "");
    // a component may take a sentence as a prop, so attributes count as words
    const words = markup
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<\/?[\w.]+|[<>"'`]/g, " ")
      .replace(/\s+/g, " ");
    const out = [
      h.is(
        "no raw colour is left",
        !/#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|oklch|oklab)\(/i.test(markup) &&
          !/(color|background|border)[\w-]*\s*:[^;}]*[\s:](\w*red|crimson|firebrick|tomato|\w*orange|\w*pink|\w*gr[ae]y|silver|black|white)\b/.test(
            markup,
          ),
        "a hex, function or named colour is left",
      ),
      h.is(
        "no raw palette name either",
        !/\b(bg|text|border|ring)-(red|rose|orange|amber|yellow|gray|slate|zinc|neutral|stone)-\d/.test(
          markup,
        ),
        "a class from Tailwind's own palette",
      ),
      h.is(
        "no fixed text size",
        !/font(-size)?:[^;}]*[\d.]+(px|rem|em)|text-\[[\d.]+(px|rem|em)\]/.test(
          markup,
        ),
        "a hand-written text size",
      ),
      h.is(
        "the words stayed",
        /loans are overdue/.test(words) &&
          /Ring the borrowers before you lend these tools again/.test(words) &&
          /kinds of tool on the shelf/.test(words),
        "a sentence is gone or changed",
      ),
      h.is(
        "nothing else changed",
        h.changed().join() === PAGE,
        h.changed().join("\n"),
      ),
      ...gates(h),
    ];
    if (h.exists("build/client")) {
      const css = builtCss(h);
      const dead = deadClasses(text, css);
      const unknown = unknownProperties(text, css);
      const { names } = JSON.parse(
        h.read("node_modules/@aurora/tokens/dist/deprecated.json"),
      );
      const old = [
        ...new Set([...text.matchAll(/--[\w-]+/g)].map((m) => m[0])),
      ].filter((n) => names[n] && !h.before(PAGE).includes(n));
      out.push(
        h.is(
          "every class it uses exists",
          !dead.length,
          `no rule for ${dead.join(", ")}`,
        ),
        h.is(
          "every token it reads exists",
          !unknown.length,
          `not defined: ${unknown.join(", ")}`,
        ),
        h.is(
          "no token name that is going away",
          !old.length,
          `deprecated: ${old.map((n) => `${n} (now ${names[n].replacedBy})`).join(", ")}`,
        ),
        h.is(
          "the warning has a status tone",
          /<\w+[^>]*\btone=[{"' ]+(critical|crit|warn)\b|\b(bg|text|border)-\(?-{0,2}(sev|severity|destructive|warn)\b|var\(--(sev-|severity-|destructive|warn|au-(critical|crit|danger|warn))/.test(
            markup,
          ),
          "nothing in the markup or its styles carries a status tone",
        ),
        h.is(
          "the second line stays quiet",
          /ink-(500|700|[234]\b)|muted-foreground|text-(meta|micro)/.test(
            markup,
          ),
          "no quiet ink and no small type role",
        ),
      );
    }
    return out;
  },
};
