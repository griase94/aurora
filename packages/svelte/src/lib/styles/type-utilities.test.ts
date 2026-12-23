// @vitest-environment node
// Guard for the type-money partial: the two caps roles exist, and every size
// is density-ready: a chain from
// the family knob through a type-role token to that role's comfortable
// fallback, as type-money.roles.ts lists it. No px list lives in this file.
import { describe, it, expect } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  TYPE_MONEY_ROLES,
  roleRem,
  type TypeMoneyRoleToken,
} from "./type-money.roles";

const css = readFileSync(
  fileURLToPath(new URL("./type-money.css", import.meta.url)),
  "utf8",
);
// Comments may quote recipes; only declarations count.
const code = css.replace(/\/\*[\s\S]*?\*\//g, "");

function block(name: string): string {
  const m = code.match(new RegExp(`@utility ${name}\\s*\\{([^}]*)\\}`));
  if (!m) throw new Error(`@utility ${name} is missing`);
  return m[1] ?? "";
}

/** Every fallback of the figure-label role in a source that is not the role's own value. */
function figureLabelCopyDrift(src: string): string[] {
  const flat = src.replace(/\s+/g, "");
  const weights = flat.match(/var\(--figure-label-weight,[^)]*\)/g) ?? [];
  const inks = flat.match(/var\(--figure-label-ink,var\(--ink-\d+\)\)/g) ?? [];
  return [
    ...weights.filter((w) => w !== "var(--figure-label-weight,500)"),
    ...inks.filter((i) => i !== "var(--figure-label-ink,var(--ink-500))"),
  ];
}

const ROLE_TOKENS = Object.keys(TYPE_MONEY_ROLES) as TypeMoneyRoleToken[];
const isRole = (t: string): t is TypeMoneyRoleToken => t in TYPE_MONEY_ROLES;

// The density partial of the density axis. Absent until the axis lands;
// the hold check below turns on by itself when it appears.
const DENSITY_CSS = fileURLToPath(new URL("./density.css", import.meta.url));

describe("type-money.css", () => {
  it.each(["text-kpi-label", "text-caps-label"])(
    "defines @utility %s",
    (name) => {
      expect(block(name).trim().length).toBeGreaterThan(0);
    },
  );

  it("text-figure-label is quiet sentence case: 12 / 500, no tracking, ink-500", () => {
    const b = block("text-figure-label").replace(/\s+/g, "");
    expect(b).toContain("font-weight:var(--figure-label-weight,500)");
    expect(b).toContain("color:var(--figure-label-ink,var(--ink-500))");
    expect(b).toContain("text-transform:var(--figure-label-transform,none)");
    expect(b).toContain("letter-spacing:var(--figure-label-tracking,0)");
  });

  it("a component's own copies of the figure-label role fall back to the same weight and ink", () => {
    // Any kit file that restates the role with its own fallbacks must agree
    // with the utility above. The checker is shown both ways on fixtures.
    const good =
      "font-weight: var(--figure-label-weight, 500); color: var(--figure-label-ink, var(--ink-500));";
    const bad =
      "font-weight: var(--figure-label-weight, 600); color: var(--figure-label-ink, var(--ink-300));";
    expect(figureLabelCopyDrift(good)).toEqual([]);
    expect(figureLabelCopyDrift(bad).length).toBe(2);
    const here = fileURLToPath(new URL("..", import.meta.url));
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (
          /\.(svelte|css)$/.test(e.name) &&
          !e.name.startsWith("type-money.")
        )
          for (const d of figureLabelCopyDrift(readFileSync(p, "utf8")))
            offenders.push(`${p}: ${d}`);
      }
    };
    walk(here);
    expect(offenders).toEqual([]);
  });

  it("text-figure-fit sizes the hero from its container, never wraps, and stays between text-figure-s and 3rem", () => {
    const b = block("text-figure-fit").replace(/\s+/g, "");
    expect(b).toContain("white-space:nowrap");
    expect(b).toContain("font-variant-numeric:tabular-nums");
    expect(b).toMatch(
      /--_figure-fit:clamp\(var\(--figure-fit-min,1\.875rem\),calc\(var\(--figure-fit-basis,100cqi\)\/\(var\(--figure-chars,9\)\*0\.62\)\),var\(--figure-fit-max,3rem\)\)/,
    );
    // The family knob is read, never written, so an ancestor can pin it.
    expect(b).toContain(
      "font-size:var(--figure-fit-size,var(--_figure-fit,var(--text-figure-s,1.875rem)))",
    );
    expect(b).not.toMatch(/(^|;)--figure-fit-size:/);
    expect(b).toContain("font-weight:var(--figure-fit-weight,700)");
    expect(b).toContain("letter-spacing:var(--figure-fit-tracking,-0.022em)");
  });

  it("text-figure-cents demotes a hero's cents by size and weight and keeps its ink", () => {
    const b = block("text-figure-cents").replace(/\s+/g, "");
    // 0.55 of a hero at text-figure-s or larger, never under 0.55 x
    // text-figure-s (so never under the 11px micro floor), never over 1em.
    expect(b).toContain(
      "font-size:min(1em,max(var(--figure-cents-size,0.55em),calc(var(--text-figure-s,1.875rem)*0.55)))",
    );
    expect(b).toContain("font-weight:var(--figure-cents-weight,600)");
    // As close as the euros, declared here so the em is the cents' own size.
    expect(b).toContain(
      "letter-spacing:var(--figure-cents-tracking,var(--figure-fit-tracking,-0.022em))",
    );
    expect(b).not.toContain("color:");
  });

  it("text-eyebrow and text-description are gone (renamed / no callers)", () => {
    expect(code).not.toMatch(/@utility text-eyebrow\b/);
    expect(code).not.toMatch(/@utility text-description\b/);
  });

  it("the two caps roles share 11 / 600 / 0.06em and differ by ink: kpi-label ink-700, caps-label ink-500", () => {
    expect(block("text-kpi-label")).toMatch(
      /var\(--kpi-label-ink,\s*var\(--ink-700\)\)/,
    );
    expect(block("text-kpi-label")).toMatch(/var\(--kpi-label-weight,\s*600\)/);
    expect(block("text-kpi-label")).toMatch(
      /var\(--kpi-label-tracking,\s*0\.06em\)/,
    );
    expect(block("text-caps-label")).toMatch(
      /var\(--caps-label-ink,\s*var\(--ink-500\)\)/,
    );
    expect(block("text-caps-label")).toMatch(
      /var\(--caps-label-weight,\s*600\)/,
    );
  });

  it("every font-size is a chain: family knob, then a type-role token, then that role's comfortable value", () => {
    expect(code).not.toMatch(/\d+(\.\d+)?px/);
    const decls = [...code.matchAll(/font-size:\s*([^;]+);/g)].map((m) =>
      m[1]!.replace(/\s+/g, ""),
    );
    expect(decls.length).toBeGreaterThan(0);
    for (const raw of decls) {
      // The cents role is relative to its hero (em), not a role of its own.
      if (raw.includes("var(--figure-cents-size,")) {
        expect(raw).toMatch(
          /^min\(1em,max\(var\(--figure-cents-size,0\.\d+em\),calc\(var\(--text-figure-s,1\.875rem\)\*0\.55\)\)\)$/,
        );
        continue;
      }
      // text-figure-fit reads its private fitted size between knob and role.
      const d = raw.includes("var(--_figure-fit,")
        ? raw.replace("var(--_figure-fit,", "").replace(/\)$/, "")
        : raw;
      const m = d.match(
        /^var\((--[\w-]+),var\((--text-[\w-]+),([\d.]+rem)\)\)$/,
      );
      expect(m, `font-size: ${raw}`).not.toBeNull();
      const [, knob, role, fallback] = m!;
      expect(knob).not.toMatch(/^--text-/);
      expect(
        isRole(role!),
        `${role} is not a role this family declares in type-money.roles.ts`,
      ).toBe(true);
      expect(fallback).toBe(roleRem(role as TypeMoneyRoleToken));
    }
  });

  it("every line-height reads the role's paired line-height token", () => {
    const decls = [...code.matchAll(/line-height:\s*([^;]+);/g)].map((m) =>
      m[1]!.replace(/\s+/g, ""),
    );
    expect(decls.length).toBeGreaterThan(0);
    const paired = ROLE_TOKENS.flatMap((t) => {
      const lh = (TYPE_MONEY_ROLES[t] as { lineHeight?: string }).lineHeight;
      return lh ? [lh] : [];
    });
    for (const d of decls) {
      const m = d.match(
        /^var\((--[\w-]+),var\((--text-[\w-]+--line-height),[\d.]+\)\)$/,
      );
      expect(m, `line-height: ${d}`).not.toBeNull();
      expect(paired).toContain(m![2]);
    }
  });

  it("reads every role type-money.roles.ts assigns to the caps utilities, and no stray one", () => {
    const read = new Set(
      [
        ...code
          .replace(/\s+/g, "")
          .matchAll(/var\((--text-[\w-]+?)(?:--line-height)?,/g),
      ].map((m) => m[1]),
    );
    const assigned = ROLE_TOKENS.filter((t) =>
      TYPE_MONEY_ROLES[t].readBy.some((r) => r.startsWith("text-")),
    );
    expect([...read].sort()).toEqual(assigned.sort());
  });

  it.skipIf(!existsSync(DENSITY_CSS))(
    "every role this family holds keeps its value in every density map (activates when density.css lands)",
    () => {
      const density = readFileSync(DENSITY_CSS, "utf8").replace(
        /\/\*[\s\S]*?\*\//g,
        "",
      );
      for (const t of ROLE_TOKENS) {
        if (!TYPE_MONEY_ROLES[t].holdsUnderCompact) continue;
        const re = new RegExp(`${t}\\s*:\\s*([\\d.]+)(rem|px)\\s*;`, "g");
        for (const m of density.matchAll(re)) {
          const px = m[2] === "rem" ? Number(m[1]) * 16 : Number(m[1]);
          expect(px, `${t} in density.css`).toBe(TYPE_MONEY_ROLES[t].px);
        }
      }
    },
  );

  it("declares nothing on :root, so islands with their own theme resolve their own ink", () => {
    expect(code).not.toMatch(/:root/);
  });
});
