// @vitest-environment node
/**
 * Chrome sentences set their code-shaped runs as code (shell/prose-split.ts),
 * so a token or a selector never breaks at its hyphen ("data- / density",
 * "[data- / theme=").
 */
import { describe, expect, it } from "vitest";
import {
  glue,
  proseParts,
} from "../../apps/docs/src/lib/kit/showcase/shell/prose-split";

const code = (s: string) => proseParts(s).filter((_, i) => i % 2 === 1);

describe("proseParts", () => {
  it("finds tokens, files, classes, attributes, formatters and code points", () => {
    expect(
      code(
        'Set --radius-card in aurora.css:12, use rounded-nested and data-density="compact", formatMoney and U+202F.',
      ),
    ).toEqual([
      "--radius-card",
      "aurora.css:12",
      "rounded-nested",
      'data-density="compact"',
      "formatMoney",
      "U+202F",
    ]);
  });

  it("keeps an attribute selector chain whole and finds the .dark twin", () => {
    expect(
      code('on [data-theme="aurora"][data-brand="yours"], with a .dark twin'),
    ).toEqual(['[data-theme="aurora"][data-brand="yours"]', ".dark"]);
    expect(code("mit einem .dark-Zwilling")).toEqual([".dark"]);
  });

  it("leaves plain prose alone", () => {
    expect(
      code("A brand is custom properties only. Dark mode is darker."),
    ).toEqual([]);
    expect(proseParts("no code here").join("")).toBe("no code here");
  });
});

describe("proseParts: backticked runs", () => {
  /** parts alternate plain, code, plain, code, ...: always an odd count, plain at the even indexes. */
  const odd = (s: string) => {
    const parts = proseParts(s);
    expect(parts.length % 2).toBe(1);
    return parts;
  };

  it("sets a backticked run as code and leaves no backtick behind", () => {
    const parts = odd(
      "Import from `@aurora/svelte/<entry>` and `@aurora/tokens/css`; never a monorepo path.",
    );
    expect(parts.filter((_, i) => i % 2 === 1)).toEqual([
      "@aurora/svelte/<entry>",
      "@aurora/tokens/css",
    ]);
    expect(parts.join("")).not.toContain("`");
    expect(parts[0]).toBe("Import from ");
  });

  it("keeps two adjacent backtick runs apart", () => {
    const parts = odd("`pnpm``add`");
    expect(parts).toEqual(["", "pnpm", "", "add", ""]);
  });

  it("ends on a code run with an empty plain tail", () => {
    const parts = odd("Run `pnpm add`");
    expect(parts).toEqual(["Run ", "pnpm add", ""]);
  });

  it("starts on a code run with an empty plain head", () => {
    expect(odd("`--radius` is the knob")).toEqual([
      "",
      "--radius",
      " is the knob",
    ]);
  });

  it("finds code-shaped runs between the backticked ones", () => {
    const parts = odd("`a b` then --radius-card, then `c d`");
    expect(parts.filter((_, i) => i % 2 === 1)).toEqual([
      "a b",
      "--radius-card",
      "c d",
    ]);
  });

  it("does not span a backtick across a line", () => {
    const parts = odd("one ` two\nthree ` four");
    expect(parts.filter((_, i) => i % 2 === 1)).toEqual([]);
  });
});

describe("codePieces in prose", () => {
  it("breaks a compound selector between its brackets, and nowhere else", async () => {
    const { codePieces } =
      await import("../../apps/docs/src/lib/kit/handbuch/breakable");
    const p = codePieces('[data-theme="aurora"][data-brand="yours"]');
    expect(p.map((x) => x.text)).toEqual([
      '[data-theme="aurora"]',
      '[data-brand="yours"]',
    ]);
    expect(p.every((x) => x.nowrap)).toBe(true);
    expect(p[0]?.breakAfter).toBe(true);
    expect(codePieces("--sev-info-on-tint")).toEqual([
      { text: "--sev-info-on-tint", nowrap: true, breakAfter: false },
    ]);
  });
});

describe("glue", () => {
  it("binds the punctuation a code run touches and trims its edge spaces", () => {
    const runs = glue(
      "the nav's ` aria-label `; the kit (`StatCardStrip`), with a `.dark` twin".split(
        /`([^`]+)`/,
      ),
    );
    expect(runs).toEqual([
      { code: false, text: "the nav's " },
      { code: true, text: "aria-label", before: "", after: ";" },
      { code: false, text: " the kit " },
      { code: true, text: "StatCardStrip", before: "(", after: ")," },
      { code: false, text: " with a " },
      { code: true, text: ".dark", before: "", after: "" },
      { code: false, text: " twin" },
    ]);
  });

  it("keeps the whole sentence", () => {
    const s = 'Set data-density="compact", then --dur-fast.';
    const flat = glue(proseParts(s))
      .map((r) => (r.code ? r.before + r.text + r.after : r.text))
      .join("");
    expect(flat).toBe(s);
  });
});

describe("proseParts on Adopt's identifiers", () => {
  it("sets arbitrary radii and the @theme block as code", () => {
    const c = proseParts(
      "Arbitrary rounded-[10px] radii; inlined by @theme inline, so",
    ).filter((_, i) => i % 2 === 1);
    expect(c).toEqual(["rounded-[10px]", "@theme inline"]);
  });
});
