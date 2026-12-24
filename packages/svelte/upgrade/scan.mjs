#!/usr/bin/env node
/**
 * Photographs an app before and after an Aurora upgrade and says which
 * differences the upgrade announced and which it did not. The package's bin
 * is `aurora-upgrade-scan`; it needs `@playwright/test` or `playwright` in
 * the app and two running builds, the old and the new:
 *
 *   pnpm exec aurora-upgrade-scan shoot   --side before [--again]
 *   pnpm exec aurora-upgrade-scan shoot   --side after
 *   pnpm exec aurora-upgrade-scan compare
 *
 *   --config <f>    the app's surfaces (default: .aurora/surfaces.mjs)
 *   --out <d>       pictures, measures and report (default: .aurora/scan)
 *   --only <a,b>    only these surfaces (`app-*` for a prefix)
 *   --widths <…>    default 390,1440,3440
 *   --schemes <…>   default light,dark
 *   --jobs <n>      pages at once (default 3)
 *   --again         a second round of `before`: what differs between the two
 *                   rounds is noise and is left out of the comparison
 *   --from <v>      compare: the Aurora version of the old build
 *   --to <v>        compare: the Aurora version of the new build
 *
 * The config exports
 *   sides     { before: "<url>", after: "<url>" }
 *   surfaces  [{ name, path, finalPath?, role?, widths?, viewport?, prepare?(page) }]
 *   state?    (side, role) => a Playwright storage state for a signed-in role
 *   locale?, timezone?   the browser's, such as "de-DE" and "Europe/Berlin"
 *   now?      a fixed time, where a page shows dates that move
 *   settle?   (page) => waits until the app's own launch screen is gone
 * `prepare` uses names people read, so that both versions follow it;
 * `viewport: true` takes the window instead of the whole page (dialogs);
 * `finalPath` is where a page that redirects ends.
 *
 * Every page's file keeps the Aurora version and the looks (`.aurora/looks.json`)
 * it was taken with; `compare` asks only the notes that differ between the
 * two sides. Shoot `before` ahead of the upgrade, in a folder that has no
 * new record yet; --from names the old version where that was not possible.
 *
 * Exit codes: 0 every difference it found is announced (they are listed with
 * their notes, to be read; places it could not compare are listed too and are
 * for a person to look at), 1 one is not or only possibly, or a page is
 * missing, 2 a usage error.
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import {
  causes,
  classify,
  grouped,
  isShared,
  looksBetween,
  match,
  pictureCauses,
  pictureDiff,
  readPng,
  withoutNoise,
} from "./compare.mjs";
import { looksOf, parseVersion } from "./looks.mjs";

/** @typedef {import("./compare.mjs").Drawn} Drawn */
/** @typedef {import("./compare.mjs").Finding} Finding */
/** @typedef {import("./compare.mjs").Shot} Shot */
/**
 * One page's file. `view` is the window's height, `scroll` how far the page
 * was scrolled, `cut` that the picture ends before the page does.
 * `facts` names what this scan could measure.
 * @typedef {{ aurora: Shot, view: number, scroll: number, cut: boolean, elements: Drawn[], facts?: string[] }} Taken
 */

const HERE = dirname(fileURLToPath(import.meta.url));
const RUN = "pnpm exec aurora-upgrade-scan";
const USAGE = `Usage: aurora-upgrade-scan shoot --side before|after [--again]
       aurora-upgrade-scan compare [--from <version>] [--to <version>]
Options: --config <file> --out <folder> --only <a,b> --widths <…> --schemes <…> --jobs <n>`;

const HELP = `${USAGE}

Shoot "before" ahead of the upgrade, twice (the second time with --again: what
moves by itself is left out), then "after", then compare.

The config, .aurora/surfaces.mjs, lists the app's pages:

  export const sides = {
    before: "http://127.0.0.1:4001",
    after: "http://127.0.0.1:4002",
  };
  export const surfaces = [
    { name: "list", path: "/orders" },
    {
      name: "new-order-dialog",
      path: "/orders",
      viewport: true, // the window, not the whole page
      prepare: (page) => page.getByRole("button", { name: "New order" }).click(),
    },
  ];
  // Optional: finalPath, role and widths per page; state(side, role) for a
  // signed-in role's storage state; settle(page) to wait for a launch screen;
  // locale ("de-DE"), timezone ("Europe/Berlin") and now, a fixed time.

A colour that differs by less than two percent is not reported: nobody sees it,
and something that moves over a gradient changes by as much. Nor is the smoothed
edge of a letter or a curve that gets lighter or darker by less than a third of
its contrast.`;
/** The tallest picture. */
const TALLEST = 8000;

/** What the caller has to put right; its message is all that is printed. */
class Wrong extends Error {}

const firstLine = (/** @type {unknown} */ e) =>
  String(/** @type {any} */ (e)?.message ?? e).split("\n")[0];

/**
 * What is measured of an element, each property with the value that says
 * nothing: `box` of every element, `text` where it writes or draws a sign,
 * `css` as the stylesheets say it (`auto`, `100%`), so that a size or a
 * margin that follows from the space around it is no change.
 */
export const FACTS = {
  text: {
    fontFamily: "",
    fontSize: "",
    fontStyle: "normal",
    fontWeight: "",
    lineHeight: "",
    letterSpacing: "normal",
    textTransform: "none",
    textDecorationLine: "none",
    textDecorationStyle: "",
    textDecorationColor: "",
    textDecorationThickness: "auto",
    textShadow: "none",
    textOverflow: "clip",
    color: "",
  },
  box: {
    backgroundColor: "rgba(0, 0, 0, 0)",
    backgroundImage: "none",
    borderTopWidth: "0px",
    borderTopStyle: "none",
    borderTopColor: "",
    borderRightWidth: "0px",
    borderRightStyle: "none",
    borderRightColor: "",
    borderBottomWidth: "0px",
    borderBottomStyle: "none",
    borderBottomColor: "",
    borderLeftWidth: "0px",
    borderLeftStyle: "none",
    borderLeftColor: "",
    borderTopLeftRadius: "0px",
    borderTopRightRadius: "0px",
    borderBottomRightRadius: "0px",
    borderBottomLeftRadius: "0px",
    boxShadow: "none",
    outlineWidth: "0px",
    outlineStyle: "none",
    outlineColor: "",
    outlineOffset: "0px",
    opacity: "1",
    filter: "none",
    backdropFilter: "none",
    clipPath: "none",
    overflowX: "visible",
    overflowY: "visible",
    padding: "0px",
    gap: "normal",
    display: "",
    position: "static",
    zIndex: "auto",
    order: "0",
    textAlign: "start",
    verticalAlign: "baseline",
    alignItems: "normal",
    alignSelf: "auto",
    alignContent: "normal",
    justifyContent: "normal",
    justifySelf: "auto",
    flexDirection: "row",
    flexWrap: "nowrap",
    flexGrow: "0",
    flexShrink: "1",
    objectFit: "fill",
  },
  svg: { fill: "", stroke: "none", strokeWidth: "1px" },
  css: {
    "margin-top": "0px",
    "margin-right": "0px",
    "margin-bottom": "0px",
    "margin-left": "0px",
    width: "auto",
    height: "auto",
    "min-width": "auto",
    "min-height": "auto",
    "max-width": "none",
    "max-height": "none",
    "aspect-ratio": "auto",
    "flex-basis": "auto",
    "grid-template-columns": "none",
    "grid-template-rows": "none",
    top: "auto",
    right: "auto",
    bottom: "auto",
    left: "auto",
    transform: "none",
    translate: "none",
    rotate: "none",
    scale: "none",
  },
};

/** What only `::before` and `::after` have: their box is no element's. */
const MARK = ["width", "height", "top", "right", "bottom", "left"];

/** Every fact by the name an element's style has it under. */
export const KNOWN = Object.entries(FACTS)
  .flatMap(([of, facts]) =>
    Object.keys(facts).map((p) => (of === "css" ? `css ${p}` : p)),
  )
  .concat(MARK.map((p) => `:: ${p}`));

/**
 * Elements without the facts that another scan's page does not have: `before`
 * is taken with the old package, `after` with the new one, and a fact only
 * one of them measures is no change.
 * @param {Drawn[]} elements
 * @param {string[] | undefined} mine what the scan that took them measures
 * @param {string[] | undefined} other
 */
function onlyShared(elements, mine, other) {
  if (!mine || !other) return elements;
  const alone = new Set(mine.filter((f) => !other.includes(f)));
  if (!alone.size) return elements;
  const nameOf = (/** @type {string} */ p) => {
    const mark = /^::\w+ (.+)$/.exec(p)?.[1];
    return mark && MARK.includes(mark) ? `:: ${mark}` : (mark ?? p);
  };
  return elements.map((d) => ({
    ...d,
    style: Object.fromEntries(
      Object.entries(d.style).filter(([p]) => !alone.has(nameOf(p))),
    ),
  }));
}

/**
 * Runs in the page: every visible element, `<html>` and `<body>` included, in
 * document order.
 * @param {typeof FACTS & { mark?: string[] }} facts
 */
export function measure(facts) {
  /**
   * @param {any} c a computed style
   * @param {Record<string, string>} names
   * @returns {string[][]}
   */
  const read = (c, names) =>
    Object.entries(names).flatMap(([p, nothing]) => {
      // The colour and style of a line that is not there say nothing.
      const line =
        /^(border(?:Top|Right|Bottom|Left)|outline)(?:Width|Style|Color|Offset)$/.exec(
          p,
        )?.[1];
      if (line && (c[`${line}Style`] === "none" || c[`${line}Width`] === "0px"))
        return [];
      if (p.startsWith("textDecoration") && c.textDecorationLine === "none")
        return [];
      let v = String(c[p] ?? "");
      // `start` and `left` look the same in one writing direction.
      if (p === "textAlign" && c.direction) {
        const [start, end] =
          c.direction === "rtl" ? ["right", "left"] : ["left", "right"];
        v = v === "start" || v === start ? nothing : v === "end" ? end : v;
      }
      return v === nothing ? [] : [[p, v]];
    });
  const paints = (/** @type {any} */ c) =>
    c.boxShadow !== "none" ||
    c.backgroundColor !== "rgba(0, 0, 0, 0)" ||
    c.backgroundImage !== "none" ||
    ["borderTop", "borderRight", "borderBottom", "borderLeft", "outline"].some(
      (l) => c[`${l}Width`] !== "0px" && c[`${l}Style`] !== "none",
    );
  const oneLine = (/** @type {string | null} */ s) =>
    (s ?? "").replace(/\s+/g, " ").trim();
  /** The shapes of an icon as one short word, without ids and classes. */
  const drawing = (/** @type {Element} */ svg) => {
    const shapes = svg.innerHTML
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(
        /\s(id|class|data-[\w-]+|aria-[\w-]+|(xlink:)?href)="[^"]*"/g,
        "",
      )
      .replace(/url\([^)]*\)/g, "");
    let sum = 5381;
    for (let i = 0; i < shapes.length; i++)
      sum = ((sum * 33) ^ shapes.charCodeAt(i)) >>> 0;
    return sum.toString(36);
  };
  const REPLACED =
    /^(svg|img|canvas|video|iframe|object|embed|input|select|textarea|progress|meter)$/;
  const BY_SCRIPT = [
    "top",
    "right",
    "bottom",
    "left",
    "transform",
    "translate",
  ];
  const tenth = (/** @type {number} */ v) => Math.round(v * 10) / 10;

  /** @type {Map<Element, number>} */
  const index = new Map();
  const out = [];
  for (const el of [
    document.documentElement,
    document.body,
    ...document.body.querySelectorAll("*"),
  ]) {
    const tag = el.tagName.toLowerCase();
    if (tag !== "svg" && el.closest("svg")) continue;
    const r = el.getBoundingClientRect();
    /** @type {any} */
    const c = getComputedStyle(el);
    if (r.width < 1 || r.height < 1 || c.visibility === "hidden") continue;
    const text = oneLine(
      [...el.childNodes]
        .filter((n) => n.nodeType === 3)
        .map((n) => n.nodeValue)
        .join(" "),
    );
    const mark = (/** @type {Element} */ e) =>
      e.getAttribute("data-slot") ?? e.getAttribute("data-component") ?? "";
    const slots = [];
    let parent = -1;
    for (
      let p = /** @type {Element | null} */ (el);
      p && (slots.length < 4 || parent < 0);
      p = p.parentElement
    ) {
      if (mark(p) && slots.length < 4) slots.push(mark(p));
      if (parent < 0) parent = index.get(p) ?? -1;
    }
    const slot = mark(el);
    const words =
      text ||
      el.getAttribute("aria-label") ||
      el.getAttribute("name") ||
      oneLine(el.textContent);
    const point =
      String(c.display).includes("list-item") && c.listStyleType !== "none";
    const sign = !!text || point || REPLACED.test(tag);
    let draws = sign || paints(c);
    const style = [
      ...(sign ? read(c, facts.text) : []),
      ...read(c, facts.box),
      ...(point ? [["listStyleType", String(c.listStyleType)]] : []),
      ...(tag === "svg"
        ? [...read(c, facts.svg), ["drawing", drawing(el)]]
        : []),
    ];
    for (const pseudo of ["::before", "::after"]) {
      /** @type {any} */
      const s = getComputedStyle(el, pseudo);
      if (["none", "normal", ""].includes(s.content) || s.display === "none")
        continue;
      const writes = s.content !== '""';
      if (!writes && !paints(s)) continue;
      draws = true;
      for (const [p, v] of [
        ["content", s.content],
        ...(writes ? read(s, facts.text) : []),
        ...read(s, facts.box),
        // Its box has no element: this is all that tells a mark got thicker.
        ...(facts.mark ?? []).flatMap((p) =>
          /px$/.test(s[p] ?? "") ? [[p, s[p]]] : [],
        ),
      ])
        style.push([`${pseudo} ${p}`, String(v)]);
    }
    // Where a script puts a popover stands in its style attribute.
    const inline = /** @type {HTMLElement} */ (el).style;
    const placed =
      ["absolute", "fixed"].includes(c.position) &&
      BY_SCRIPT.some((p) => inline?.getPropertyValue(p));
    const css = /** @type {any} */ (el).computedStyleMap?.();
    for (const [p, nothing] of Object.entries(facts.css)) {
      if (placed && BY_SCRIPT.includes(p)) continue;
      const v = css
        ? String(css.get(p) ?? "")
        : p.startsWith("margin")
          ? String(c.getPropertyValue(p))
          : "";
      if (v && v !== nothing) style.push([`css ${p}`, v]);
    }
    const stacks =
      c.isolation === "isolate" ||
      Number(c.opacity) < 1 ||
      !["normal", "", undefined].includes(c.mixBlendMode) ||
      [
        c.transform,
        c.translate,
        c.rotate,
        c.scale,
        c.filter,
        c.backdropFilter,
        c.perspective,
        c.clipPath,
      ].some((v) => v && v !== "none") ||
      /transform|opacity|filter/.test(c.willChange ?? "") ||
      /paint|layout|strict|content/.test(c.contain ?? "");
    const top = [":modal", ":popover-open"].some((s) => {
      try {
        return el.matches(s);
      } catch {
        return false;
      }
    });
    index.set(el, out.length);
    out.push({
      key: `${tag}${slot ? `[${slot}]` : ""} ${words.slice(0, 40)}`.trim(),
      tag,
      slot,
      text: text.slice(0, 200),
      parent,
      slots,
      x: tenth(r.x),
      y: tenth(r.y + scrollY),
      w: tenth(r.width),
      h: tenth(r.height),
      style: Object.fromEntries(style),
      draws,
      placed,
      ...(stacks ? { stacks } : {}),
      ...(top ? { top } : {}),
    });
  }
  return out;
}

/** Runs in the page: what a scroller inside the page hides, in px. */
function hiddenHeight() {
  let most = 0;
  for (const el of document.querySelectorAll("main, main *, body > *")) {
    const o = getComputedStyle(el).overflowY;
    if ((o === "auto" || o === "scroll") && el.clientWidth > innerWidth / 2)
      most = Math.max(most, el.scrollHeight - el.clientHeight);
  }
  return most;
}

/**
 * Why a page that loaded is not the one asked for, or null.
 * @param {string} expected the URL it should end at
 * @param {string} final the URL it ended at
 * @param {number | undefined} status
 */
export function pageProblem(expected, final, status) {
  if (status !== undefined && status >= 400) return `answered ${status}`;
  const want = new URL(expected);
  const is = new URL(final);
  /** The path, with a hash that is one (`#/list`). */
  const path = (/** @type {URL} */ url) =>
    decodeURI(url.pathname).replace(/(.)\/+$/, "$1") +
    (/^#!?\//.test(url.hash) ? url.hash : "");
  const help = "sign the role in, or name finalPath in the config";
  if (want.origin !== is.origin)
    return `ended at ${is.origin}, not ${want.origin}: ${help}`;
  if (path(want) !== path(is))
    return `ended at ${path(is)}, not ${path(want)}: ${help}`;
  for (const [name, value] of want.searchParams)
    if (!is.searchParams.getAll(name).includes(value))
      return `ended without ${name}=${value}: ${help}`;
  return null;
}

/**
 * The kit's component names, and every slot its shipped components write.
 * @returns {{ components: string[], slots?: string[] }}
 */
function readKit() {
  const file = join(HERE, "../kit.json");
  if (!existsSync(file))
    throw new Wrong(
      `${file} is missing: install the packed Aurora package again.`,
    );
  /** @type {string[]} */
  const components = JSON.parse(readFileSync(file, "utf8")).components.map(
    (/** @type {any} */ c) => c.folder.split("/").pop(),
  );
  const folder = ["../dist/components", "../src/lib/components"]
    .map((d) => join(HERE, d))
    .find((d) => existsSync(d));
  const slots =
    folder &&
    readdirSync(folder, { recursive: true, encoding: "utf8" })
      .filter(
        (f) => /\.(svelte|js|ts)$/.test(f) && !/\.(test|stories)\./.test(f),
      )
      .flatMap((f) =>
        [
          ...readFileSync(join(folder, f), "utf8").matchAll(
            /data-(?:slot|component)["']?\s*[=:]\s*["']([\w-]+)["']/g,
          ),
        ].map((m) => String(m[1])),
      );
  return {
    components: [...new Set(components)],
    ...(slots?.length ? { slots: [...new Set(slots)] } : {}),
  };
}

/** @param {string} file @param {string} todo */
function readJson(file, todo) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    throw new Wrong(`${file} cannot be read: ${todo}`);
  }
}

/** `home.390.light` is the surface `home`. */
const surfaceOf = (/** @type {string} */ page) =>
  page.replace(/\.\d+\.[^.]+$/, "");

/**
 * Which names `--only` picks; a word that picks none is a mistake.
 * @param {string | undefined} only
 * @param {string[]} names
 */
function pick(only, names) {
  if (only === undefined) return new Set(names);
  const words = only.split(",").map((w) => w.trim());
  const is = (/** @type {string} */ w, /** @type {string} */ name) =>
    w.endsWith("*") ? name.startsWith(w.slice(0, -1)) : name === w;
  for (const w of words)
    if (!names.some((n) => is(w, n)))
      throw new Wrong(
        `--only ${w} matches no surface. There are: ${[...new Set(names)].join(", ") || "none"}`,
      );
  return new Set(names.filter((n) => words.some((w) => is(w, n))));
}

/**
 * @typedef {{ cwd: string, entries: import("./looks.mjs").Entry[], version: string, kit?: { components: string[], slots?: string[] }, chromium?: any, require?: (name: string) => any, log: (line: string) => void }} Setting
 * @typedef {{ side?: string, again: boolean, config: string, out: string, only?: string, widths: string, schemes: string, jobs: string, from?: string, to?: string }} Values
 */

/** @param {Values} values @param {Setting} setting */
async function shoot(values, setting) {
  const { cwd, log } = setting;
  const side = values.side;
  if (side !== "before" && side !== "after")
    throw new Wrong("shoot needs --side before or --side after");
  if (values.again && side === "after")
    throw new Wrong("--again goes with --side before");
  const file = resolve(cwd, values.config);
  if (!existsSync(file))
    throw new Wrong(
      `${file} is missing: write it (sides and surfaces) or name it with --config.`,
    );
  /** @type {any} */
  let config;
  try {
    config = await import(pathToFileURL(file).href);
  } catch (e) {
    throw new Wrong(`${file} does not load: ${firstLine(e)}. Correct it.`);
  }
  if (!URL.canParse(config.sides?.[side]))
    throw new Wrong(`${file} exports no URL as sides.${side}: add it.`);
  if (
    !Array.isArray(config.surfaces) ||
    !config.surfaces.length ||
    config.surfaces.some((/** @type {any} */ s) => !s?.name || !s.path)
  )
    throw new Wrong(
      `${file} exports no list surfaces of { name, path }: add it.`,
    );
  const widths = values.widths.split(",").map(Number);
  if (widths.some((w) => !Number.isInteger(w) || w < 1))
    throw new Wrong(`--widths ${values.widths} is no list of whole numbers`);

  const picked = pick(
    values.only,
    config.surfaces.map((/** @type {any} */ s) => s.name),
  );
  /** @type {{ s: any, width: number, scheme: string }[]} */
  const work = config.surfaces
    .filter((/** @type {any} */ s) => picked.has(s.name))
    .flatMap((/** @type {any} */ s) =>
      widths
        .filter((w) => !s.widths || s.widths.includes(w))
        .flatMap((width) =>
          values.schemes.split(",").map((scheme) => ({ s, width, scheme })),
        ),
    );
  if (!work.length)
    throw new Wrong(`no picked surface is shown at --widths ${values.widths}`);
  // Compared without case: a disk may not tell `List` from `list`.
  const names = config.surfaces.map((/** @type {any} */ s) =>
    String(s.name).toLowerCase(),
  );
  const bad =
    names.find((/** @type {string} */ n) => /[\\/:,]/.test(n)) ??
    names.find((/** @type {string} */ n, /** @type {number} */ i) =>
      names.includes(n, i + 1),
    );
  if (bad !== undefined)
    throw new Wrong(
      `${file}: "${bad}" is used twice or has one of / \\ : , in it; a surface's name is its file's name.`,
    );
  if (work.some((w) => w.s.role) && typeof config.state !== "function")
    throw new Wrong(`${file} names a role and exports no state(): add it.`);

  let { chromium } = setting;
  if (!chromium) {
    const require = setting.require ?? createRequire(join(cwd, "package.json"));
    for (const name of ["@playwright/test", "playwright"])
      try {
        chromium ??= require(name).chromium;
      } catch {
        // The next name, or the message below.
      }
    if (!chromium)
      throw new Wrong(
        "Playwright is not installed in this app: run pnpm add -D @playwright/test, then pnpm exec playwright install chromium.",
      );
  }
  let browser;
  try {
    browser = await chromium.launch();
  } catch (e) {
    throw new Wrong(
      `The browser does not start (${firstLine(e)}): run pnpm exec playwright install chromium.`,
    );
  }

  const total = work.length;
  /** @type {string[]} */
  const failed = [];
  const to = join(values.out, values.again ? "noise" : side);
  try {
    const record = join(cwd, ".aurora/looks.json");
    /** @type {Shot} */
    const aurora = {
      version: setting.version,
      looks: existsSync(record)
        ? (readJson(record, "restore it from git.").looks ?? {})
        : {},
    };
    const states = new Map();
    for (const role of new Set(work.map((w) => w.s.role).filter(Boolean)))
      try {
        states.set(role, await config.state(side, role, browser));
      } catch (e) {
        throw new Wrong(
          `state("${side}", "${role}") in ${file} failed: ${firstLine(e)}`,
        );
      }

    mkdirSync(to, { recursive: true });
    const idOf = (/** @type {typeof work[number]} */ w) =>
      `${w.s.name}.${w.width}.${w.scheme}`;
    const fail = (/** @type {string} */ id, /** @type {string} */ why) => {
      rmSync(join(to, `${id}.png`), { force: true });
      writeFileSync(join(to, `${id}.json`), JSON.stringify({ failed: why }));
    };
    // No page keeps an older run's files, also when this one breaks off. A
    // second round belongs to the first it was taken after.
    for (const w of work) {
      fail(idOf(w), "the run stopped before this page");
      if (side === "before" && !values.again)
        for (const end of ["png", "json"])
          rmSync(join(values.out, "noise", `${idOf(w)}.${end}`), {
            force: true,
          });
    }

    const one = async () => {
      for (let w = work.shift(); w; w = work.shift()) {
        const { s, width, scheme } = w;
        const id = idOf(w);
        const height = width < 600 ? 844 : width > 2000 ? 1440 : 900;
        const phone = width < 600;
        let context;
        try {
          context = await browser.newContext({
            storageState: s.role ? states.get(s.role) : undefined,
            viewport: { width, height },
            colorScheme: scheme,
            reducedMotion: "reduce",
            locale: config.locale,
            timezoneId: config.timezone,
            serviceWorkers: "block",
            isMobile: phone,
            hasTouch: phone,
          });
          const page = await context.newPage();
          page.setDefaultTimeout(10_000);
          if (config.now) await page.clock.setFixedTime(new Date(config.now));
          const url = config.sides[side] + s.path;
          const response = await page.goto(url);
          const status = response?.status();
          if (status >= 400) throw new Error(`${s.path} answered ${status}`);
          await config.settle?.(page);
          const rightPage = () => {
            const problem = pageProblem(
              s.finalPath ? config.sides[side] + s.finalPath : url,
              page.url(),
              status,
            );
            if (problem) throw new Error(`${s.path} ${problem}`);
          };
          rightPage();
          await page.evaluate(() => document.fonts.ready);
          await s.prepare?.(page);
          let view = height;
          let cut = false;
          let tall = height;
          if (!s.viewport) {
            await page.waitForTimeout(150);
            // Room made for a scroller inside can make its content taller.
            let more = await page.evaluate(hiddenHeight);
            for (let i = 0; i < 4 && more > 2 && view < TALLEST; i++) {
              view = Math.min(view + more, TALLEST);
              await page.setViewportSize({ width, height: view });
              more = await page.evaluate(hiddenHeight);
            }
            tall = await page.evaluate(() => {
              scrollTo(0, 0);
              return document.documentElement.scrollHeight;
            });
            cut = more > 2 || tall > TALLEST;
          }
          await page.waitForTimeout(250);
          // A page may send a visitor away only once its script runs.
          if (!s.prepare) rightPage();
          const elements = await page.evaluate(measure, {
            ...FACTS,
            mark: MARK,
          });
          const scroll = s.viewport ? await page.evaluate(() => scrollY) : 0;
          await page.screenshot({
            path: join(to, `${id}.png`),
            fullPage: !s.viewport,
            ...(tall > TALLEST
              ? { clip: { x: 0, y: 0, width, height: TALLEST } }
              : {}),
            animations: "disabled",
            caret: "hide",
          });
          /** @type {Taken} */
          const taken = {
            aurora,
            view,
            scroll,
            cut,
            elements,
            facts: KNOWN,
          };
          writeFileSync(join(to, `${id}.json`), JSON.stringify(taken));
        } catch (e) {
          failed.push(`${id}: ${firstLine(e)}`);
          fail(id, String(firstLine(e)));
        } finally {
          await context?.close();
        }
      }
    };
    await Promise.all(Array.from({ length: Number(values.jobs) || 1 }, one));
  } finally {
    await browser.close();
  }
  log(`${total - failed.length} of ${total} taken into ${to}`);
  for (const f of failed) log(`  not taken: ${f}`);
  const again = values.again ? " --again" : "";
  if (failed.length) {
    const names = [
      ...new Set(failed.map((f) => surfaceOf(String(f.split(": ")[0])))),
    ];
    log(
      `Next: correct these pages, then ${RUN} shoot --side ${side}${again} --only ${names.join(",")}`,
    );
  } else
    log(
      `Next: ${RUN} ${side === "after" ? "compare" : again ? "shoot --side after" : "shoot --side before --again"}`,
    );
  return failed.length ? 1 : 0;
}

/** @param {Values} values @param {Setting} setting */
function compare(values, setting) {
  const { log } = setting;
  const { out } = values;
  const pagesOf = (/** @type {string} */ side) =>
    existsSync(join(out, side))
      ? readdirSync(join(out, side))
          .filter((f) => /\.\d+\.[^.]+\.json$/.test(f))
          .map((f) => f.slice(0, -".json".length))
      : [];
  const everyPage = [
    ...new Set([...pagesOf("before"), ...pagesOf("after")]),
  ].sort();
  if (!everyPage.length)
    throw new Wrong(
      `There is nothing to compare in ${out}: run ${RUN} shoot --side before first.`,
    );
  const picked = pick(values.only, everyPage.map(surfaceOf));
  const pages = everyPage.filter((p) => picked.has(surfaceOf(p)));
  const again = (/** @type {string} */ side, /** @type {string} */ page) =>
    `run ${RUN} shoot --side ${side === "noise" ? "before --again" : side} --only ${surfaceOf(page)}`;

  /** @returns {Taken | { failed: string }} */
  const load = (/** @type {string} */ side, /** @type {string} */ page) => {
    const file = join(out, side, `${page}.json`);
    if (!existsSync(file)) return { failed: "never taken" };
    const data = readJson(file, `${again(side, page)}.`);
    if (typeof data.failed === "string") return data;
    if (!Array.isArray(data.elements) || !data.aurora)
      throw new Wrong(`${file} is from an older scan: ${again(side, page)}.`);
    return data;
  };
  const png = (/** @type {string} */ side, /** @type {string} */ page) => {
    const file = join(out, side, `${page}.png`);
    if (!existsSync(file))
      throw new Wrong(`${file} is missing: ${again(side, page)}.`);
    return readFileSync(file);
  };
  const decode = (
    /** @type {Buffer} */ bytes,
    /** @type {string} */ side,
    /** @type {string} */ page,
  ) => {
    try {
      return readPng(bytes);
    } catch (e) {
      throw new Wrong(
        `${join(out, side, `${page}.png`)} cannot be read (${firstLine(e)}): ${again(side, page)}.`,
      );
    }
  };
  const versioned = (
    /** @type {Shot} */ shot,
    /** @type {string | undefined} */ version,
    /** @type {string} */ option,
  ) => {
    const v = version ?? shot.version;
    if (!parseVersion(v))
      throw new Wrong(
        `"${v}" is no Aurora version: name one like 1.2.3 with ${option}.`,
      );
    return { ...shot, version: v };
  };

  const kit = setting.kit ?? readKit();
  const { components } = kit;
  const looks = looksOf(setting.entries);
  const byId = new Map(looks.map((l) => [l.id, l]));
  const shared = (/** @type {string} */ name) =>
    isShared(name, components, kit.slots);

  /** @type {string[]} */
  const lost = [];
  /** @type {Set<string>} */
  const redo = new Set();
  /** @type {{ page: string, finding: Finding }[]} */
  const all = [];
  /** @type {{ page: string, finding: Finding }[]} */
  const noisy = [];
  /** @type {string[]} */
  const notes = [];
  /** @type {Set<string>} */
  const unmeasured = new Set();
  /** @type {string | null} */
  let sameVersion = null;
  let compared = 0;
  for (const page of pages) {
    let a = load("before", page);
    let b = load("after", page);
    if ("failed" in a || "failed" in b) {
      for (const [side, t] of /** @type {const} */ ([
        ["before", a],
        ["after", b],
      ]))
        if ("failed" in t) {
          lost.push(`${page}: ${side} ${t.failed}`);
          redo.add(`${side}|${surfaceOf(page)}`);
        }
      continue;
    }
    compared++;
    const facts = { a: a.facts, b: b.facts };
    for (const f of facts.a && facts.b ? [...facts.a, ...facts.b] : [])
      if (!facts.a?.includes(f) || !facts.b?.includes(f)) unmeasured.add(f);
    a = { ...a, elements: onlyShared(a.elements, facts.a, facts.b) };
    b = { ...b, elements: onlyShared(b.elements, facts.b, facts.a) };
    const before = versioned(a.aurora, values.from, "--from");
    const after = versioned(b.aurora, values.to, "--to");
    if (before.version === after.version) sameVersion = before.version;
    const announced = looksBetween(looks, before, after);

    const pairs = match(a.elements, b.elements);
    const found = causes(a.elements, b.elements, components, {
      view: { before: a.view, after: b.view },
      pairs,
    });
    const n = existsSync(join(out, "noise", `${page}.json`))
      ? load("noise", page)
      : null;
    if (n && "failed" in n)
      notes.push(`${page}: no second round to tell noise by: ${n.failed}`);
    const sameApp =
      n &&
      !("failed" in n) &&
      n.aurora.version === a.aurora.version &&
      JSON.stringify(n.aurora.looks) === JSON.stringify(a.aurora.looks);
    if (n && !("failed" in n) && !sameApp)
      notes.push(
        `${page}: the second round of before is of another version and was not used: ${again("noise", page)}`,
      );
    const second = n && !("failed" in n) && sameApp ? n : null;
    const secondPairs = second && match(a.elements, second.elements);
    const noise =
      second && secondPairs
        ? causes(a.elements, second.elements, components, {
            view: { before: a.view, after: second.view },
            pairs: secondPairs,
          })
        : [];
    const { left, dropped } = withoutNoise(found, noise);

    const bytes = { a: png("before", page), b: png("after", page) };
    if (!bytes.a.equals(bytes.b)) {
      const old = {
        list: a.elements,
        picture: decode(bytes.a, "before", page),
        scroll: a.scroll,
      };
      const zones =
        second && secondPairs && !bytes.a.equals(png("noise", page))
          ? pictureDiff(
              old,
              {
                list: second.elements,
                picture: decode(png("noise", page), "noise", page),
                scroll: second.scroll,
              },
              secondPairs.to,
            )
          : new Map();
      const seen = pictureCauses(
        old,
        {
          list: b.elements,
          picture: decode(bytes.b, "after", page),
          scroll: b.scroll,
        },
        pairs.to,
        found,
        components,
        zones,
      );
      // No note speaks for what no measure shows.
      for (const c of seen.found)
        all.push({ page, finding: { ...c, by: [], possibly: [] } });
      for (const key of seen.unchecked)
        notes.push(
          `${page}: inside "${key}", whose own look changed, the pictures were not compared`,
        );
      for (const i of zones.keys())
        notes.push(
          `${page}: ${i < 0 ? "a part of the page" : `"${a.elements[i]?.key}"`} looks different in both rounds of before, left out there`,
        );
    }
    if (a.cut || b.cut)
      notes.push(
        `${page}: the picture does not reach the end of the page, only the measures do`,
      );
    for (const finding of classify(left, announced, shared))
      all.push({ page, finding });
    for (const finding of classify(dropped, [])) noisy.push({ page, finding });
  }

  if (unmeasured.size)
    notes.push(
      `every page: only one of the two scans measured ${[...unmeasured].join(", ").replace(/:: /g, "::before/::after ")}; there only the pictures were compared`,
    );
  const groups = grouped(all);
  writeFileSync(
    join(out, "report.json"),
    JSON.stringify(
      { pages: compared, lost, groups, noise: grouped(noisy), notes },
      null,
      2,
    ),
  );
  const open = groups.filter((g) => !g.by.length && !g.possibly.length);
  const maybe = groups.filter((g) => g.possibly.length);
  const known = groups.filter((g) => g.by.length);
  const where = (/** @type {string[]} */ list) =>
    `${list.slice(0, 3).join(", ")}${list.length > 3 ? " and more (report.json)" : ""}`;
  const line = (/** @type {typeof groups[number]} */ g) =>
    `${g.component ?? "?"}: ${g.what} | "${g.example}" on ${where(g.pages)}`;
  /** Under each look what it says and what was measured, to be compared. */
  const byNote = (
    /** @type {typeof groups} */ list,
    /** @type {"by" | "possibly"} */ field,
  ) => {
    for (const ids of new Set(list.map((g) => g[field].join(",")))) {
      for (const id of ids.split(",")) {
        const l = byId.get(id);
        log(`  ${id} (${l?.components.join(", ")})`);
        log(`    was: ${l?.was ?? "the note does not say"}`);
        log(`    now: ${l?.now ?? "the note does not say"}`);
      }
      for (const g of list.filter((o) => o[field].join(",") === ids))
        log(`    measured: ${line(g)}`);
    }
  };
  if (open.length) {
    log("\nNot announced:");
    for (const g of open) log(`  ${line(g)}`);
  }
  if (maybe.length) {
    log("\nPossibly announced by a note that may show anywhere: judge each:");
    byNote(maybe, "possibly");
  }
  if (known.length) {
    log("\nAnnounced: check that this is what the note says:");
    byNote(known, "by");
  }
  if (noisy.length) {
    log("\nLeft out, because two rounds of before differ there too:");
    for (const g of grouped(noisy)) log(`  ${line(g)}`);
  }
  if (notes.length) {
    log("\nNot fully checked:");
    for (const n of notes) log(`  ${n}`);
  }
  if (lost.length) {
    log("\nNot compared:");
    for (const l of lost) log(`  ${l}`);
  }

  log("");
  if (!open.length && !maybe.length && !lost.length)
    log(
      known.length
        ? `Every difference ${notes.length ? "that could be compared" : "it found"} is announced.`
        : "No difference to explain.",
    );
  if (notes.length)
    log('Look at the places under "Not fully checked" yourself.');
  if (sameVersion && (open.length || maybe.length))
    log(
      `Both sides were taken with Aurora ${sameVersion}, so no note lies between them. If the old build has an older one: ${RUN} compare --from <old version>`,
    );
  for (const side of ["before", "after"]) {
    const names = [...redo]
      .filter((r) => r.startsWith(`${side}|`))
      .map((r) => r.slice(side.length + 1));
    if (names.length)
      log(`Next: ${RUN} shoot --side ${side} --only ${names.join(",")}`);
  }
  if (open.length || maybe.length) {
    const names = [
      ...new Set([...open, ...maybe].flatMap((g) => g.pages.map(surfaceOf))),
    ];
    log(`Look at: ${out}/before/<page>.png and ${out}/after/<page>.png`);
    log(
      `Next: correct what is not wanted, then ${RUN} shoot --side after --only ${names.join(",")}`,
    );
  }
  const ids = [
    ...new Set([...known, ...maybe].flatMap((g) => [...g.by, ...g.possibly])),
  ];
  if (ids.length)
    log(
      `To keep an old look: pnpm exec aurora-upgrade keep <id> (${ids.join(", ")})`,
    );
  return open.length || maybe.length || lost.length ? 1 : 0;
}

/**
 * @param {string[]} argv
 * @param {Partial<Setting>} [setting]
 * @returns {Promise<number>} the exit code
 */
export async function main(argv, setting = {}) {
  const log = setting.log ?? console.log;
  try {
    let args;
    try {
      args = parseArgs({
        args: argv,
        allowPositionals: true,
        options: {
          side: { type: "string" },
          again: { type: "boolean", default: false },
          config: { type: "string", default: ".aurora/surfaces.mjs" },
          out: { type: "string", default: ".aurora/scan" },
          only: { type: "string" },
          widths: { type: "string", default: "390,1440,3440" },
          schemes: { type: "string", default: "light,dark" },
          jobs: { type: "string", default: "3" },
          from: { type: "string" },
          to: { type: "string" },
          help: { type: "boolean", short: "h", default: false },
        },
      });
    } catch (e) {
      throw new Wrong(`${firstLine(e)}\n${USAGE}`);
    }
    if (args.values.help) {
      log(HELP);
      return 0;
    }
    const cwd = setting.cwd ?? process.cwd();
    const own = (/** @type {string} */ f) =>
      readJson(join(HERE, f), "install the Aurora package again.");
    /** @type {Setting} */
    const full = {
      ...setting,
      cwd,
      log,
      entries: setting.entries ?? own("entries.json").entries,
      version: setting.version ?? own("../package.json").version,
    };
    const values = { ...args.values, out: resolve(cwd, args.values.out) };
    if (args.positionals[0] === "shoot") return await shoot(values, full);
    if (args.positionals[0] === "compare") return compare(values, full);
    throw new Wrong(USAGE);
  } catch (e) {
    if (!(e instanceof Wrong)) throw e;
    log(e.message);
    return 2;
  }
}

const invoked = process.argv[1];
if (
  invoked &&
  statSync(invoked, { throwIfNoEntry: false }) &&
  realpathSync(invoked) === realpathSync(fileURLToPath(import.meta.url))
)
  process.exitCode = await main(process.argv.slice(2));
