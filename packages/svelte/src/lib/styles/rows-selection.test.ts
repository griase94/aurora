/**
 * Guards for packages/svelte/src/lib/styles/rows-selection.css (fast lane: it reads the file
 * off disk).
 *
 * - hover only under a hover-capable pointer (no sticky tint after a tap),
 * - one shape: selection and focus draw on the same ::before layer,
 * - every transition has a reduced-motion branch,
 * - brand-safe: no raw hex and no pixel radius (tokens only, with fallbacks),
 * - CASCADE: a regex cannot see specificity, which is how an earlier version shipped a
 *   selected rule at (0,3,2) that silently beat the (0,2,1) focus ring. The
 *   last block parses the rules, computes selector specificity per Selectors
 *   Level 4 (:where = 0; :is/:has/:not = heaviest argument) and resolves the
 *   winning ::before box-shadow for each state combination, the way the
 *   browser would. This is a simulation: it does not replace a computed-style
 *   check in a real browser.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const css = readFileSync(join(__dirname, "rows-selection.css"), "utf8");
const code = css.replace(/\/\*[\s\S]*?\*\//g, "");

describe("rows-selection.css", () => {
  it("hover lives only inside @media (hover: hover)", () => {
    expect(code.match(/\.row-interactive:hover::before/g)?.length).toBe(1);
    const media = code.slice(code.indexOf("@media (hover: hover)"));
    const body = media.slice(0, media.indexOf("}\n  }"));
    expect(body).toContain(".row-interactive:hover::before");
  });

  it("selection counts data-selected, aria-selected, aria-checked and a checked checkbox label", () => {
    const sel = code.slice(code.indexOf(".row-interactive:where("));
    for (const s of [
      "[data-selected]",
      '[aria-selected="true"]',
      '[aria-checked="true"]',
      ':has(> input[type="checkbox"]:checked)',
    ]) {
      expect(sel.slice(0, 300)).toContain(s);
    }
  });

  it("focus is drawn on the same ::before shape, also for focus inside the row", () => {
    expect(code).toMatch(
      /\.row-interactive:focus-visible::before,\s*\.row-interactive:has\(:focus-visible\)::before\s*\{[^}]*box-shadow:\s*0 0 0 2px var\(--ring\)/,
    );
  });

  it("transitions have a reduced-motion branch", () => {
    const block = code.slice(
      code.indexOf("@media (prefers-reduced-motion: reduce)"),
    );
    expect(block).toMatch(
      /\.row-interactive::before\s*\{\s*transition:\s*none/,
    );
  });

  it("is brand-safe: no raw hex, radius only through tokens", () => {
    expect(code).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(code).toMatch(
      /border-radius:\s*var\(--row-radius,\s*var\(--au-radius-control/,
    );
  });

  describe("cascade: the state that should show is the one that wins", () => {
    type Spec = [number, number, number];

    /** Split on top-level commas (outside parentheses and brackets). */
    function splitTop(list: string): string[] {
      const out: string[] = [];
      let depth = 0;
      let cur = "";
      for (const ch of list) {
        if (ch === "(" || ch === "[") depth++;
        if (ch === ")" || ch === "]") depth--;
        if (ch === "," && depth === 0) {
          out.push(cur.trim());
          cur = "";
        } else cur += ch;
      }
      if (cur.trim()) out.push(cur.trim());
      return out;
    }

    const add = (a: Spec, b: Spec): Spec => [
      a[0] + b[0],
      a[1] + b[1],
      a[2] + b[2],
    ];
    const cmp = (a: Spec, b: Spec) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
    const max = (xs: Spec[]) =>
      xs.reduce((m, x) => (cmp(x, m) > 0 ? x : m), [0, 0, 0] as Spec);

    /** Specificity of one complex selector (Selectors Level 4). */
    function specificity(sel: string): Spec {
      let spec: Spec = [0, 0, 0];
      let i = 0;
      while (i < sel.length) {
        const ch = sel[i] ?? "";
        if (ch === "#") {
          spec = add(spec, [1, 0, 0]);
          i = skipIdent(i + 1);
        } else if (ch === ".") {
          spec = add(spec, [0, 1, 0]);
          i = skipIdent(i + 1);
        } else if (ch === "[") {
          spec = add(spec, [0, 1, 0]);
          i = sel.indexOf("]", i) + 1;
        } else if (ch === ":" && sel[i + 1] === ":") {
          spec = add(spec, [0, 0, 1]);
          i = skipIdent(i + 2);
        } else if (ch === ":") {
          const end = skipIdent(i + 1);
          const name = sel.slice(i + 1, end);
          if (sel[end] === "(") {
            let depth = 0;
            let j = end;
            for (; j < sel.length; j++) {
              if (sel[j] === "(") depth++;
              if (sel[j] === ")" && --depth === 0) break;
            }
            const arg = sel.slice(end + 1, j);
            if (name === "where") {
              /* zero */
            } else if (["is", "has", "not"].includes(name)) {
              spec = add(
                spec,
                max(
                  splitTop(arg).map((a) =>
                    specificity(a.replace(/^[>+~]\s*/, "")),
                  ),
                ),
              );
            } else spec = add(spec, [0, 1, 0]);
            i = j + 1;
          } else {
            spec = add(spec, [0, 1, 0]);
            i = end;
          }
        } else if (/[a-zA-Z*]/.test(ch)) {
          const end = skipIdent(i);
          if (ch !== "*") spec = add(spec, [0, 0, 1]);
          i = end === i ? i + 1 : end;
        } else i++;
      }
      return spec;

      function skipIdent(k: number) {
        while (k < sel.length && /[-\w*]/.test(sel[k] ?? "")) k++;
        return k;
      }
    }

    it("the calculator agrees with the spec on known cases", () => {
      expect(specificity(".a:is(.b, :has(> .c .d))::before")).toEqual([
        0, 3, 1,
      ]);
      expect(
        specificity(".a:where([x], :has(> input:checked))::before"),
      ).toEqual([0, 1, 1]);
      expect(specificity(".a:focus-visible::before")).toEqual([0, 2, 1]);
    });

    /** Top-level rules (outside @media) that paint box-shadow on ::before, in source order. */
    const rules: { selectors: string[]; shadow: string; order: number }[] = [];
    {
      const marker = "@layer aurora.components {";
      const body = code.slice(code.indexOf(marker) + marker.length);
      let depth = 0;
      let start = 0;
      let order = 0;
      let prelude = "";
      for (let i = 0; i < body.length; i++) {
        const ch = body[i];
        if (ch === "{") {
          if (depth === 0) prelude = body.slice(start, i).trim();
          depth++;
          start = i + 1;
        } else if (ch === "}") {
          if (depth === 1 && !prelude.startsWith("@")) {
            const decl = body.slice(start, i);
            const m = decl.match(/box-shadow:\s*([^;]+);/);
            if (m)
              rules.push({
                selectors: splitTop(prelude),
                shadow: (m[1] ?? "").replace(/\s+/g, " "),
                order: order++,
              });
          }
          depth--;
          start = i + 1;
        }
      }
    }

    /** Which box-shadow wins on a row in the given states? */
    function winner(states: {
      selected?: boolean;
      focus?: boolean;
      ledger?: boolean;
    }) {
      const matches = (sel: string) => {
        const needsSel = sel.includes(":where(");
        const needsFocus = sel.includes("focus-visible");
        const needsLedger = sel.includes('[data-variant="ledger"]');
        return (
          (!needsSel || !!states.selected) &&
          (!needsFocus || !!states.focus) &&
          (!needsLedger || !!states.ledger)
        );
      };
      let best: { spec: Spec; order: number; shadow: string } | null = null;
      for (const r of rules)
        for (const sel of r.selectors) {
          if (!sel.endsWith("::before") || !matches(sel)) continue;
          const spec = specificity(sel);
          if (
            !best ||
            cmp(spec, best.spec) > 0 ||
            (cmp(spec, best.spec) === 0 && r.order > best.order)
          )
            best = { spec, order: r.order, shadow: r.shadow };
        }
      return best?.shadow ?? "none";
    }

    it("parses the selected, focus and selected+focus rules", () => {
      expect(rules.length).toBeGreaterThanOrEqual(3);
    });

    it("the selected rule weighs one class, so no state rule can lose to it", () => {
      const selected = rules.find((r) =>
        r.selectors.some((x) =>
          /^\.row-interactive:where\([^]*\)::before$/.test(x),
        ),
      );
      expect(selected).toBeDefined();
      expect(specificity(selected!.selectors[0] ?? "")).toEqual([0, 1, 1]);
      expect(specificity(".row-interactive:focus-visible::before")).toEqual([
        0, 2, 1,
      ]);
      expect(specificity(".row-interactive:active::before")).toEqual([0, 2, 1]);
    });

    it("focused, unselected: the 2px ring", () => {
      expect(winner({ focus: true })).toBe("0 0 0 2px var(--ring)");
    });

    it("selected in a ledger: a flush wash, no inset edge; focus still draws its ring", () => {
      expect(winner({ selected: true, ledger: true })).toBe("none");
      expect(winner({ selected: true, focus: true, ledger: true })).toContain(
        "0 0 0 2px var(--ring)",
      );
      expect(winner({ focus: true, ledger: true })).toBe(
        "0 0 0 2px var(--ring)",
      );
    });

    it("selected, unfocused: the 1px inset edge only", () => {
      const s = winner({ selected: true });
      expect(s).toMatch(/^inset 0 0 0 1px/);
      expect(s).not.toContain("var(--ring)");
    });

    it("selected AND focused: edge and ring, separated by a surface gap (WCAG 2.4.7)", () => {
      const s = winner({ selected: true, focus: true });
      // Round 3: a 2px band in the surface colour paints on top of a 3px
      // edge, so exactly 1px of edge shows, 2px away from the outer ring.
      // Round 2's edge sat flush against the ring and read as one 3px ring.
      const layers = splitTop(s);
      expect(layers).toHaveLength(3);
      expect(layers[0]).toBe("inset 0 0 0 2px var(--row-surface, var(--card))");
      expect(layers[1]).toMatch(
        /^inset 0 0 0 3px color-mix\(in oklab, var\(--au-primary-mix-source\)/,
      );
      expect(layers[2]).toBe("0 0 0 2px var(--ring)");
    });

    it("the row's own kit Checkbox draws no second ring (it reads --control-focus-ring)", () => {
      const hook =
        code.match(
          /(\.row-interactive > \[data-slot="checkbox-box"\][^{]*)\{([^}]*)\}/,
        ) ?? null;
      expect(hook).not.toBeNull();
      expect(hook![1]).toContain(
        '.row-interactive > [data-slot="checkbox"] > [data-slot="checkbox-box"]',
      );
      expect(hook![2]).toMatch(/--control-focus-ring:\s*none/);
      // Round 4: the forced-colors twin, or a row in forced colors gets two outlines.
      expect(hook![2]).toMatch(/--control-focus-outline:\s*none/);
      // Round 4: the declared opt-in reaches a Checkbox at any depth.
      expect((hook![1] ?? "").replace(/\s+/g, " ")).toContain(
        '.row-interactive [data-slot="checkbox"][data-row-control] > [data-slot="checkbox-box"]',
      );
    });

    it("forced colors: selected is a border and focus an outline, so both survive together", () => {
      const fc = code.slice(code.indexOf("@media (forced-colors: active)"));
      const sel = fc.match(/:where\([^]*?\)::before\s*\{([^}]*)\}/)?.[1] ?? "";
      const foc =
        fc.match(/:focus-visible::before,[^{]*\{([^}]*)\}/)?.[1] ?? "";
      expect(sel).toMatch(/border:\s*1px solid Highlight/);
      expect(sel).not.toContain("outline");
      expect(foc).toMatch(/outline:\s*2px solid CanvasText/);
      expect(foc).not.toContain("border");
    });

    it("mixes colour in one space: oklab", () => {
      const rulesOnly = code.replace(/\/\*[^]*?\*\//g, "");
      expect(rulesOnly).not.toContain("in oklch");
    });

    it("press paints over a selected row's wash (press weighs more than selected)", () => {
      const press =
        code.match(/\.row-interactive:active::before\s*\{[^}]*\}/)?.[0] ?? "";
      expect(press).toContain("--row-press");
      expect(code.indexOf(".row-interactive:active::before")).toBeGreaterThan(
        code.indexOf(".row-interactive:where("),
      );
    });
  });
});

describe("the ledger status column (quiet when settled)", () => {
  /** Every rule whose selector names the status track's pill, with its body. */
  const rules = [
    ...code.matchAll(
      /([^{}]*\[data-slot="row-status-track"\][^{}]*)\{([^}]*)\}/g,
    ),
  ].map((m) => ({
    selector: (m[1] ?? "").replace(/\s+/g, " ").trim(),
    body: m[2] ?? "",
  }));

  it("a settled (neutral) status loses fill, edge and shadow and reads in ink-500", () => {
    const quiet = rules.find((r) => /\[data-tone="neutral"\]/.test(r.selector));
    expect(
      quiet,
      "a rule for the neutral pill in the status track",
    ).toBeDefined();
    expect(quiet!.selector).toMatch(/\[data-slot="status-pill"\]/);
    // Only a ledger's track opts in: an invoice's track holds a neutral
    // „Offen" pill that must keep its fill.
    expect(quiet!.selector).toMatch(
      /\[data-slot="row-status-track"\]\[data-ledger\]/,
    );
    expect(quiet!.body).toMatch(/background-color:\s*transparent\s*!important/);
    expect(quiet!.body).toMatch(/border-color:\s*transparent\s*!important/);
    expect(quiet!.body).toMatch(/box-shadow:\s*none\s*!important/);
    expect(quiet!.body).toMatch(/color:\s*var\(--ink-500\)\s*!important/);
  });

  it("warn, critical and open pills keep their pill: no rule names another tone", () => {
    for (const r of rules)
      expect(r.selector).not.toMatch(/data-tone="(warn|critical|open)"/);
  });

  it("outweighs the archived row's muted pill, which it follows in the file", () => {
    const quietAt = code.search(
      /\[data-slot="row-status-track"\][^{]*\[data-tone="neutral"\]/,
    );
    const mutedAt = code.search(
      /\[data-muted\]\s*\[data-slot="entity-row-trail"\]\s*\[data-slot="status-pill"\]/,
    );
    expect(mutedAt).toBeGreaterThan(-1);
    expect(quietAt).toBeGreaterThan(mutedAt);
    // (0,4,0) and (0,5,0): the quiet rule outweighs the muted one and also
    // comes later, so it wins between the two !important rules.
    const quiet = rules.find((r) =>
      /\[data-tone="neutral"\]/.test(r.selector),
    )!;
    expect(quiet.selector.match(/\[[^\]]+\]/g)?.length).toBeGreaterThanOrEqual(
      4,
    );
  });
});

describe("the Sphäre fact and Chromium's stale text width", () => {
  /** Every rule as [selector, body], comments stripped, outermost blocks flattened. */
  const rules = [...code.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    selector: m[1]!.replace(/\s+/g, " ").trim(),
    body: m[2]!,
  }));

  it("is never a clipping box: every meta fact that clips leaves the Sphäre out", () => {
    const clips = rules.filter(
      (r) =>
        r.selector.includes('[data-slot="entity-row-meta"] >') &&
        /overflow:\s*hidden/.test(r.body),
    );
    expect(clips.length).toBeGreaterThan(0);
    for (const r of clips)
      for (const part of r.selector.split(/,(?![^(]*\))/))
        expect(part, part).toContain("[data-meta-sphere]");
  });

  it("a measured row gets a font of its own, so its text is shaped afresh both ways", () => {
    const own = rules.find((r) => r.selector === "[data-row-fit-measure]");
    expect(own?.body).toMatch(/font-synthesis-small-caps:\s*none/);
  });
});
