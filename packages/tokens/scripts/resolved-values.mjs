#!/usr/bin/env node
/**
 * resolved-values: what every custom property and every theme utility
 * resolves to in a browser, in Light and Dark.
 *
 * The token layer is a contract on RESOLVED values: a role may be renamed,
 * re-tiered or written with `light-dark()`, and a consumer must still paint
 * the same pixel. This script proves that. It compiles a stylesheet entry
 * with Tailwind (the same Vite plugin a consumer runs), loads the result in
 * Chromium on a root that carries the theme attribute, and reads:
 *
 *   properties  every custom property a rule declares, resolved on the root:
 *               a colour as the computed `color`, a gradient as the computed
 *               `background-image`, a shadow as the computed `box-shadow`,
 *               anything else as its substituted text;
 *   utilities   the computed `background-color`, `box-shadow` and
 *               `border-radius` of every colour, shadow and radius utility
 *               the Tailwind mapping names.
 *
 * Usage
 *   node packages/tokens/scripts/resolved-values.mjs --entry <css> --out <json>
 *   node packages/tokens/scripts/resolved-values.mjs --entry <css> --against <json>
 *
 * `--against` reads a stored table and exits 1 when a name of that table is
 * missing or resolves differently; names the table does not hold are new and
 * are listed, not compared. `--root-attrs 'data-theme="aurora"'` sets the
 * attributes of the root (default: the legacy theme attribute); `--dark`
 * names how Dark is switched on (default: the class `dark`). `--tailwind`
 * appends `@import "tailwindcss"` for an entry that leaves it to its
 * consumer (the kit's own `styles/index.css`). `--production` runs the
 * stylesheet through Vite's production CSS pipeline first, so the table is
 * what a built app paints, lowered `light-dark()` and fallbacks included.
 * `--p3` emulates a wide-gamut screen (`color-gamut: p3`), so the table is
 * what a P3 display paints.
 *
 * Every run also checks the mode switch below the root, and exits 1 when it
 * breaks: a nested scope (the root attributes on a child) is Light inside a
 * Dark root and Dark inside a Light root when it carries the Dark switch,
 * with the `dark:` variant agreeing. A subtree that sets only `color-scheme`
 * is reported, not judged: it is no mode switch (docs/design/kit/theming.md).
 * A run whose compiled CSS paints no utility at all fails too: an empty
 * build would otherwise read as a table of transparent colours.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const require = createRequire(join(REPO, "package.json"));

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
}

const entryArg = arg("entry");
if (!entryArg) {
  console.error(
    "resolved-values: --entry <css> is required (the stylesheet to measure)",
  );
  process.exit(2);
}
const entry = resolve(REPO, entryArg);
const out = arg("out");
const against = arg("against");
const rootAttrs = arg("root-attrs", 'data-theme="aurora"');
const darkSwitch = arg("dark", 'class="dark"');
const production = process.argv.includes("--production");
const p3 = process.argv.includes("--p3");
/** A `dark:` utility the build must emit, for the scope checks. */
const DARK_PROBE = "dark:bg-[#010203]";
const mapping = resolve(
  REPO,
  arg("mapping", "packages/tokens/src/lib/tailwind.css"),
);

/** Every utility the Tailwind mapping names, as classes the build must emit. */
function utilityClasses(table) {
  if (table) return Object.keys(table.light.utilities);
  const css = readFileSync(mapping, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const names = new Set();
  for (const m of css.matchAll(/--(color|shadow|radius)-([a-z0-9-]+)\s*:/g)) {
    const [, family, name] = m;
    if (name.includes("--")) continue;
    names.add(
      family === "color"
        ? `bg-${name}`
        : family === "shadow"
          ? `shadow-${name}`
          : `rounded-${name}`,
    );
  }
  return [...names].sort();
}

async function compile(classes) {
  const { build } = await import(
    require.resolve("vite").replace(/index\.cjs$/, "dist/node/index.js")
  ).catch(() => import("vite"));
  const tailwindcss = (await import("@tailwindcss/vite")).default;
  const work = join(REPO, "node_modules/.cache/aurora-resolved-values");
  rmSync(work, { recursive: true, force: true });
  mkdirSync(work, { recursive: true });
  writeFileSync(
    join(work, "classes.html"),
    [...classes, DARK_PROBE].map((c) => `<i class="${c}"></i>`).join("\n"),
  );
  const rel = relative(work, entry).split("\\").join("/");
  writeFileSync(
    join(work, "probe.css"),
    `@import "${rel}";\n${process.argv.includes("--tailwind") ? '@import "tailwindcss";\n' : ""}@source "./classes.html";\n`,
  );
  // Joined, so no tool that scans for import statements reads one here.
  writeFileSync(
    join(work, "probe.js"),
    ["import", JSON.stringify("./probe.css")].join(" ") + ";\n",
  );
  await build({
    root: work,
    configFile: false,
    logLevel: "error",
    plugins: [tailwindcss()],
    build: {
      outDir: join(work, "dist"),
      emptyOutDir: true,
      // `--production` keeps Vite's own CSS pipeline (Lightning CSS: it
      // minifies, lowers light-dark() and adds lab() fallbacks), which is
      // what a consumer's build ships. Without it the stylesheet is read as
      // written.
      ...(production ? {} : { cssMinify: false, minify: false }),
      rollupOptions: {
        input: join(work, "probe.js"),
        output: { assetFileNames: "[name][extname]" },
      },
    },
  });
  return readFileSync(join(work, "dist/probe.css"), "utf8");
}

/** Runs in the page: the resolved table for the root's current mode. */
function probe(classes) {
  const root = document.documentElement;
  const names = new Set();
  const walk = (rules) => {
    for (const rule of rules) {
      if (rule.style) {
        for (let i = 0; i < rule.style.length; i++) {
          const p = rule.style[i];
          if (p.startsWith("--")) names.add(p);
        }
      }
      if (rule.cssRules) walk(rule.cssRules);
    }
  };
  for (const sheet of document.styleSheets) walk(sheet.cssRules);

  const el = document.createElement("div");
  root.appendChild(el);
  const cs = getComputedStyle(root);
  const properties = {};
  for (const name of [...names].sort()) {
    const raw = cs.getPropertyValue(name).trim().replace(/\s+/g, " ");
    if (raw === "") continue;
    let value = raw;
    let kind = "text";
    for (const [k, prop] of [
      ["color", "color"],
      ["image", "background-image"],
      ["shadow", "box-shadow"],
    ]) {
      if (CSS.supports(prop, raw)) {
        el.style.cssText = `${prop}: var(${name})`;
        value = getComputedStyle(el).getPropertyValue(prop);
        kind = k;
        break;
      }
    }
    properties[name] = `${kind}: ${value}`;
  }

  const utilities = {};
  el.style.cssText = "";
  for (const cls of classes) {
    el.className = cls;
    const s = getComputedStyle(el);
    utilities[cls] = cls.startsWith("bg-")
      ? s.backgroundColor
      : cls.startsWith("shadow-")
        ? s.boxShadow
        : s.borderTopLeftRadius;
  }
  el.remove();
  return { properties, utilities };
}

/**
 * Runs in the page: the background of each utility on an element inside
 * the subtree `selector`, and whether the `dark:` probe is on there.
 */
function probeSubtree([selector, classes, darkProbe]) {
  const host = document.querySelector(selector);
  const el = document.createElement("div");
  host.appendChild(el);
  const out = {};
  for (const cls of classes) {
    el.className = cls;
    out[cls] = getComputedStyle(el).backgroundColor;
  }
  el.className = darkProbe;
  out[darkProbe] = getComputedStyle(el).backgroundColor;
  el.remove();
  return out;
}

async function measure(css, classes) {
  const { chromium } = require("@playwright/test");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    if (p3) {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Emulation.setEmulatedMedia", {
        features: [{ name: "color-gamut", value: "p3" }],
      });
    }
    const style = `<style>${css.replace(/<\/style/gi, "<\\/style")}</style>`;
    const table = {};
    const subtrees = {};
    const bg = classes.filter((c) => c.startsWith("bg-"));
    for (const mode of ["light", "dark"]) {
      const attrs = mode === "dark" ? `${rootAttrs} ${darkSwitch}` : rootAttrs;
      // A nested scope of the other mode, and a subtree that only sets
      // color-scheme to the other mode.
      const nested = mode === "dark" ? rootAttrs : `${rootAttrs} ${darkSwitch}`;
      const other = mode === "dark" ? "light" : "dark";
      await page.setContent(
        `<!doctype html><html ${attrs}><head>${style}</head><body><div id="nested" ${nested}></div><div id="scheme" style="color-scheme: ${other}"></div></body></html>`,
      );
      table[mode] = await page.evaluate(probe, classes);
      subtrees[mode] = {
        nested: await page.evaluate(probeSubtree, ["#nested", bg, DARK_PROBE]),
        scheme: await page.evaluate(probeSubtree, ["#scheme", bg, DARK_PROBE]),
      };
    }
    return { table, subtrees };
  } finally {
    await browser.close();
  }
}

/** The scope checks: problems that fail the run, and notes. */
function checkSubtrees(table, subtrees) {
  const problems = [];
  const notes = [];
  for (const mode of ["light", "dark"]) {
    const other = mode === "dark" ? "light" : "dark";
    const { nested, scheme } = subtrees[mode];
    // A nested scope of the other mode paints that mode's table.
    for (const [cls, want] of Object.entries(table[other].utilities)) {
      if (!cls.startsWith("bg-")) continue;
      if (nested[cls] !== want)
        problems.push(
          `a ${other} scope inside a ${mode} root: ${cls} is ${nested[cls]}, the ${other} table says ${want}`,
        );
    }
    const darkOn = nested[DARK_PROBE] === "rgb(1, 2, 3)";
    if (darkOn !== (other === "dark"))
      problems.push(
        `a ${other} scope inside a ${mode} root: the dark: variant is ${darkOn ? "on" : "off"}`,
      );
    const flipped = Object.keys(scheme).filter(
      (cls) =>
        cls.startsWith("bg-") && scheme[cls] !== table[mode].utilities[cls],
    );
    notes.push(
      `color-scheme: ${other} alone inside a ${mode} root: ${flipped.length} of ${Object.keys(table[mode].utilities).filter((c) => c.startsWith("bg-")).length} colour utilities changed (no mode switch; use a scope)`,
    );
  }
  return { problems, notes };
}

const stored = against
  ? JSON.parse(readFileSync(resolve(REPO, against), "utf8"))
  : undefined;
const classes = utilityClasses(stored);
const css = await compile(classes);
const { table, subtrees } = await measure(css, classes);

// An empty build reads as a table of transparent colours: fail instead.
const painted = Object.entries(table.light.utilities).filter(
  ([cls, value]) => cls.startsWith("bg-") && value !== "rgba(0, 0, 0, 0)",
);
if (painted.length === 0) {
  console.error(
    "resolved-values: the compiled CSS paints no colour utility; the build is empty or broken. Rerun.",
  );
  process.exit(1);
}

const scopes = checkSubtrees(table, subtrees);
for (const note of scopes.notes) console.log(note);
if (scopes.problems.length) {
  console.log(scopes.problems.join("\n"));
  process.exitCode = 1;
}

if (out) {
  const file = resolve(REPO, out);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(table, null, 1) + "\n");
  const n = Object.keys(table.light.properties).length;
  const u = Object.keys(table.light.utilities).length;
  console.log(
    `wrote ${relative(REPO, file)}: ${n} properties, ${u} utilities, Light and Dark`,
  );
}

if (stored) {
  const differences = [];
  const added = [];
  for (const mode of ["light", "dark"]) {
    for (const part of ["properties", "utilities"]) {
      const before = stored[mode][part];
      const after = table[mode][part];
      for (const [name, value] of Object.entries(before)) {
        if (!(name in after)) differences.push(`${mode} ${name}: missing`);
        else if (after[name] !== value)
          differences.push(
            `${mode} ${name}\n    was ${value}\n    is  ${after[name]}`,
          );
      }
      if (mode === "light")
        for (const name of Object.keys(after))
          if (!(name in before)) added.push(name);
    }
  }
  const compared =
    Object.keys(stored.light.properties).length +
    Object.keys(stored.light.utilities).length;
  console.log(
    `compared ${compared} names per mode against ${against}: ${differences.length} differences, ${added.length} new names`,
  );
  if (process.argv.includes("--list-new") && added.length)
    console.log(added.join("\n"));
  if (differences.length) {
    console.log(differences.join("\n"));
    process.exit(1);
  }
}
