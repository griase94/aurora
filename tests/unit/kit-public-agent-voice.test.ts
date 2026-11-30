// @vitest-environment node
/**
 * The public agent files speak to a consumer: no owner name, no ticket numbers, no
 * decision-option letters, no repo paths. The emitters pass their
 * text through `public-voice.ts`; `llm:check` fails any file it left a hit in.
 */
import { STAND_IN_NAMES } from "../../apps/docs/scripts/private-names.mjs";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  VOICE,
  publicMarkdown,
  publicSentence,
} from "../../apps/docs/scripts/public-voice";
import {
  componentRefs,
  elementOfAttributes,
  inheritsLine,
  prose,
  promotedType,
  sourceFacts,
  storyFacts,
  withoutMaintainerTags,
} from "../../apps/docs/scripts/kit-index";

const REPO = resolve(__dirname, "..", "..");

describe("publicSentence", () => {
  it("drops a decision parenthetical and keeps the sentence", () => {
    for (const [from, to] of [
      ["Pinned to the card (#" + "356 H1).", "Pinned to the card."],
      ["Takes a lead (S" + "I‑D" + "3 B).", "Takes a lead."],
      ["Shows the result (A, default).", "Shows the result."],
      ["Wins the row (Alex 08.10, combinable).", "Wins the row."],
      [
        "The list picks its band (D" + "5 = A, Alex 24.10.2026).",
        "The list picks its band.",
      ],
      ["Hides the sum (r4 critique A).", "Hides the sum."],
    ] as const)
      expect(publicSentence(from)).toBe(to);
  });

  it("drops a sentence that is about the decision itself", () => {
    expect(
      publicSentence("Shows the count. Alex's pick, shipped. Resets the page."),
    ).toBe("Shows the count. Resets the page.");
    expect(publicSentence("Read `$lib/engines/money` for it.")).toBe("");
  });

  it("leaves a plain consumer sentence alone", () => {
    const text = "Opens the menu; `Esc` closes it (see the Confirm pattern).";
    expect(publicSentence(text)).toBe(text);
    expect(VOICE.test(text)).toBe(false);
  });
});

describe("publicMarkdown", () => {
  it("drops a Studio section, option rows and a decision paragraph; keeps fences and prose", () => {
    const md = [
      "# Page",
      "",
      "Opens on press (#" + "341).",
      "",
      "## Decisions in the Studio",
      "",
      "Alex picks here.",
      "",
      "| Pick | What |",
      "|---|---|",
      "| T" + "F-3 A | count |",
      "",
      "## Variants",
      "",
      "| When | Then |",
      "|---|---|",
      "| T" + "F-2 B (default) | indigo |",
      "| small | one line |",
      "",
      "```svelte",
      "<Thing /> <!-- (#" + "341) -->",
      "```",
    ].join("\n");
    const out = publicMarkdown(md);
    expect(out).toContain("Opens on press.");
    expect(out).not.toMatch(/Studio|T[F]-3|T[F]-2/);
    for (const name of STAND_IN_NAMES) expect(out).not.toContain(name);
    expect(out).toContain("| small | one line |");
    expect(out).toContain("<Thing /> <!-- (#" + "341) -->");
  });
});

describe("the maintainer tags", () => {
  const mdx =
    "Before.\n<KitInternalOnly>\nAlex picks.\n</KitInternalOnly>\nAfter.";
  it("drops the element and its content in a public build, keeps the content internally", () => {
    expect(prose(mdx, true)).not.toContain("KitInternalOnly");
    for (const name of STAND_IN_NAMES)
      expect(prose(mdx, true)).not.toContain(name);
    expect(prose(mdx, true)).toContain("After.");
    expect(withoutMaintainerTags(mdx, false)).toContain("Alex picks.");
    expect(withoutMaintainerTags(mdx, false)).not.toContain("<Kit");
    expect(
      withoutMaintainerTags("<KitMaintainer>x</KitMaintainer>y", true),
    ).toBe("y");
  });
});

describe("a note that points at another component", () => {
  it("names a component and links it, never a repo folder", () => {
    const known = new Map([["DropdownMenu", "dropdown-menu"]]);
    expect(
      componentRefs("Use `ui/dropdown-menu`.", { base: "/h", known }),
    ).toBe("Use [DropdownMenu](/h/c/dropdown-menu.md).");
    expect(componentRefs("`ui/hero-field/AmountField`", { known })).toBe(
      "`AmountField`",
    );
  });
});

describe("the element attributes a component forwards", () => {
  it("reads the element from a svelte/elements type and phrases one line", () => {
    expect(elementOfAttributes("HTMLSelectAttributes")).toBe("select");
    expect(elementOfAttributes("HTMLAnchorAttributes")).toBe("a");
    expect(elementOfAttributes("HTMLAttributes", "HTMLDivElement")).toBe("div");
    expect(elementOfAttributes("WithElementRef")).toBeNull();
    expect(inheritsLine(["button", "a"])).toMatch(
      /^Also takes every `<button>` and `<a>` attribute/,
    );
    expect(inheritsLine(undefined)).toBeNull();
  });

  it("types a promoted prop from the element or its default", () => {
    expect(promotedType("type", ["button", "a"])).toBe(
      '"button" | "submit" | "reset"',
    );
    expect(promotedType("value", ["select"])).toBe("any");
    expect(promotedType("sideOffset", [], "4")).toBe("number");
  });
});

describe("a page's Overview does not repeat the header's purpose line", () => {
  it("no component page opens '01 Overview' with its purpose's first sentence", () => {
    const norm = (s: string) =>
      s
        .toLowerCase()
        .replace(/[^a-z0-9äöüß]+/g, " ")
        .trim();
    const first = (s: string) => s.split(/(?<=[.!?])\s+/)[0] ?? "";
    const repeats: string[] = [];
    for (const s of storyFacts()) {
      if (!s.mdx || !s.purpose) continue;
      const mdx = readFileSync(join(REPO, s.mdx), "utf8");
      const m = /^## 0?1 Overview\s*\n([\s\S]*?)(?=^## |<Canvas)/m.exec(mdx);
      const body = (m?.[1] ?? "")
        .trim()
        .split(/\n\s*\n/)[0]!
        .replace(/\n/g, " ");
      if (!body) continue;
      const a = norm(first(body));
      const b = norm(first(s.purpose));
      if (
        a === b ||
        (a.length > 12 && b.startsWith(a)) ||
        (b.length > 12 && a.startsWith(b))
      )
        repeats.push(s.mdx);
    }
    expect(repeats).toEqual([]);
  });
});

describe("a story's controls and argTypes speak to a consumer", () => {
  /** The text inside the braces that open at `from`. */
  const braces = (text: string, from: number): string => {
    let depth = 0;
    for (let i = from; i < text.length; i += 1) {
      if (text[i] === "{") depth += 1;
      else if (text[i] === "}" && --depth === 0) return text.slice(from + 1, i);
    }
    return "";
  };
  const stories = storyFacts()
    .filter((s) => s.source?.startsWith("packages/svelte/"))
    .map((s) => ({
      file: s.file,
      studio: new Set(
        sourceFacts(join(REPO, s.source!))
          .props.filter((p) => p.studio)
          .map((p) => p.name),
      ),
      text: readFileSync(join(REPO, s.file), "utf8"),
    }));

  it("controls.include never lists a Studio knob", () => {
    const bad: string[] = [];
    for (const s of stories) {
      const inc = /controls:\s*\{\s*include:\s*\[([^\]]*)\]/.exec(s.text)?.[1];
      for (const name of [...(inc ?? "").matchAll(/["'](\w+)["']/g)].map(
        (m) => m[1]!,
      ))
        if (s.studio.has(name)) bad.push(`${s.file}: ${name}`);
    }
    expect(bad).toEqual([]);
  });

  it("no argType of a public prop carries a decision code, a ticket or a repo constant", () => {
    const bad: string[] = [];
    for (const s of stories) {
      const at = s.text.indexOf("argTypes:");
      if (at < 0) continue;
      const body = braces(s.text, s.text.indexOf("{", at));
      for (const m of body.matchAll(/(?:^|[\s,{])(\w+):\s*\{/g)) {
        const name = m[1]!;
        if (s.studio.has(name)) continue;
        const entry = braces(body, m.index! + m[0].length - 1);
        const desc = /description:\s*("(?:[^"\\]|\\.)*"|`[^`]*`)/.exec(
          entry,
        )?.[1];
        if (
          desc &&
          (VOICE.test(desc) || /\b[A-Z][A-Z0-9]*_[A-Z0-9_]+\b/.test(desc))
        )
          bad.push(`${s.file}: ${name}: ${desc.slice(0, 90)}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
