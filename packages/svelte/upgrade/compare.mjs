/**
 * What a person would see change between two measured pages, and which
 * upgrade note announces it: the pure half of `aurora-upgrade-scan`.
 *
 * A page is a list of its visible elements with what each draws (scan.mjs
 * measures them), in document order. Elements of both sides are paired. One
 * whose own style, text or size differs is a cause; one that only moved
 * follows from a cause and is not reported. Where the measures cannot tell,
 * the difference is reported with "possibly", never dropped. The pictures are
 * compared element by element, each at its own place, for what no measure
 * shows.
 */
import { inflateSync } from "node:zlib";
import { compareVersions, parseVersion } from "./looks.mjs";

/**
 * `parent` is an index into the same list, -1 for none. `text` is the
 * element's own text. `draws: false` marks a box that paints nothing itself;
 * `placed` one that a script positions (a popover); `stacks` one that layers
 * what is inside it by itself, `top` one the browser shows over the page.
 * @typedef {{ key: string, tag: string, slot: string, text: string, parent: number, slots: string[], x: number, y: number, w: number, h: number, style: Record<string, string>, draws?: boolean, placed?: boolean, stacks?: boolean, top?: boolean }} Drawn
 * @typedef {{ prop: string, text: string }} Difference
 * @typedef {{ key: string, id: string, a: number, b: number, slots: string[], component: string | null, inherited?: boolean, changes: Difference[], what: string[], from?: { key: string, component: string | null }, at?: string }} Cause
 * @typedef {{ id: string, components: string[] }} Announced
 * @typedef {Cause & { by: string[], possibly: string[] }} Finding
 * @typedef {{ version: string, looks: Record<string, { state: string }> }} Shot
 * @typedef {{ width: number, height: number, pixels: Uint32Array }} Picture
 * @typedef {{ x0: number, y0: number, x1: number, y1: number }} Region
 */

/** Sizes that differ by less than this are rounding. */
const SIZE = 1.5;

/**
 * Two pixels are one colour up to this step per channel: something that moves
 * over a gradient changes by as much, and nobody sees it.
 */
const STEP = 4;

/** Properties that change a picture and move nothing. */
const PAINT =
  /colou?r|shadow|opacity|radius|decoration|backgroundImage|filter|fill|stroke|drawing|outline|clipPath|zIndex/i;
/** Properties that show through, or lie over, everything inside. */
const THROUGH =
  /^(background|opacity|filter|backdropFilter|css transform|css scale|css rotate|clipPath|::)/;
/** Properties that change a line around an element, not what is in it. */
const LINE = /^(border|outline|boxShadow)/;
/** Those of them that reach past its box. */
const AROUND = /^(outline|boxShadow)/;
/** Properties by which an element moves itself or its neighbours. */
const PLACE =
  /^(css|position|display|align|justify|order|flex|gap|padding|verticalAlign|textAlign)/;

/** What says only that an element is elsewhere. */
const MOVED = /^(space|moved|css (margin|top|right|bottom|left))/;

/** The parts of a note that are no component on a page. */
export const ANYWHERE = [
  "tokens",
  "styles",
  "_shared",
  "motion",
  "field-class",
];

const flat = (/** @type {string} */ s) =>
  s.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();

/**
 * @template T
 * @param {readonly T[]} list
 * @param {number} i an index inside the list
 */
const at = (list, i) => /** @type {T} */ (list[i]);

/** @param {string} slot @param {string} name */
const belongs = (slot, name) =>
  slot === flat(name) || slot.startsWith(`${flat(name)}-`);

/**
 * The component an element belongs to: the innermost `data-slot` that is a
 * component's name or starts with one (`date-field-quick`), longest name
 * first.
 * @param {string[]} slots innermost first
 * @param {string[]} components folder names
 */
export function componentOfSlots(slots, components) {
  const names = [...components].sort((a, b) => b.length - a.length);
  for (const slot of slots)
    for (const name of names) if (belongs(slot, name)) return name;
  return null;
}

/**
 * Whether a name in a note matches no element, so that its change may show on
 * any: a shared part, or a component that marks nothing with its name.
 * @param {string} name
 * @param {string[]} components the kit's
 * @param {readonly string[]} [slots] every slot the kit writes, when known
 */
export const isShared = (name, components, slots) =>
  ANYWHERE.includes(name) ||
  !components.some((c) => flat(c) === flat(name)) ||
  (!!slots && !slots.some((s) => belongs(s, name)));

/**
 * The looks that differ between two shots: those of the versions in between
 * that the app did not keep, and those it holds differently on each side.
 * @template {{ id: string, version: string }} L
 * @param {L[]} looks
 * @param {Shot} before
 * @param {Shot} after
 * @returns {L[]}
 */
export function looksBetween(looks, before, after) {
  const upgraded = compareVersions(before.version, after.version) < 0;
  return looks.filter((l) => {
    const old = before.looks[l.id]?.state;
    const now = after.looks[l.id]?.state;
    // A note no release carries yet belongs to the newer side.
    const released = parseVersion(l.version);
    if (released && compareVersions(l.version, after.version) > 0) return false;
    const between = released
      ? compareVersions(l.version, before.version) > 0
      : upgraded;
    return between ? now !== "kept" : old !== now;
  });
}

/** @param {Drawn[]} list */
function childrenOf(list) {
  /** @type {number[][]} */
  const out = list.map(() => []);
  list.forEach((d, i) => {
    if (d.parent >= 0) at(out, d.parent).push(i);
  });
  return out;
}

const near = (/** @type {Drawn} */ a, /** @type {Drawn} */ b) =>
  Math.abs(a.x - b.x) <= SIZE && Math.abs(a.y - b.y) <= SIZE;

/** The shared area of two boxes, as a part of both together. */
function overlap(/** @type {Drawn} */ a, /** @type {Drawn} */ b) {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (w <= 0 || h <= 0) return 0;
  return (w * h) / (a.w * a.h + b.w * b.h - w * h);
}

/**
 * Pairs the elements of two pages: by what they are and say (with what stands
 * around them first), then by their order inside a paired parent, then by
 * their place.
 * @param {Drawn[]} before
 * @param {Drawn[]} after
 * @returns {{ to: number[], from: number[] }} the partner's index, -1 for none
 */
export function match(before, after) {
  const to = before.map(() => -1);
  const from = after.map(() => -1);
  const pair = (/** @type {number} */ i, /** @type {number} */ j) => {
    to[i] = j;
    from[j] = i;
  };
  const name = (/** @type {Drawn} */ d) => `${d.slot || d.tag}|${d.text}`;

  const byName = (
    /** @type {(d: Drawn, list: Drawn[]) => string | null} */ nameOf,
  ) => {
    /** @type {Map<string, { a: number[], b: number[] }>} */
    const groups = new Map();
    const put = (
      /** @type {Drawn[]} */ list,
      /** @type {number[]} */ partner,
      /** @type {"a" | "b"} */ side,
    ) =>
      list.forEach((d, i) => {
        const n = at(partner, i) < 0 ? nameOf(d, list) : null;
        if (n === null) return;
        const g = groups.get(n) ?? { a: [], b: [] };
        g[side].push(i);
        groups.set(n, g);
      });
    put(before, to, "a");
    put(after, from, "b");
    for (const { a, b } of groups.values()) {
      // One was added or removed: those that stayed in place are the same.
      if (a.length !== b.length)
        for (const i of a) {
          const j = b.find(
            (k) => at(from, k) < 0 && near(at(before, i), at(after, k)),
          );
          if (j !== undefined) pair(i, j);
        }
      const rest = b.filter((j) => at(from, j) < 0);
      for (const i of a.filter((k) => at(to, k) < 0)) {
        const j = rest.shift();
        if (j !== undefined) pair(i, j);
      }
    }
  };
  // Three levels of names around it tell one row's button from the next's.
  byName((d, list) => {
    let out = `${name(d)}|${d.key}`;
    let p = d.parent;
    for (let n = 0; n < 3 && p >= 0; n++, p = at(list, p).parent)
      out += `<${at(list, p).key}`;
    return out;
  });
  byName((d) => (d.text || d.slot ? name(d) : null));

  const kids = childrenOf(after);
  const roots = after.flatMap((d, j) => (d.parent < 0 ? [j] : []));
  const inParent = () =>
    before.forEach((d, i) => {
      if (at(to, i) >= 0) return;
      const p = d.parent < 0 ? -1 : at(to, d.parent);
      if (d.parent >= 0 && p < 0) return;
      const free = (d.parent < 0 ? roots : at(kids, p)).filter(
        (j) => at(from, j) < 0,
      );
      const same = (/** @type {(n: Drawn) => boolean} */ is) =>
        free.find((j) => is(at(after, j)));
      const j =
        same((n) => !!d.text && n.tag === d.tag && n.text === d.text) ??
        same((n) => n.tag === d.tag && n.slot === d.slot) ??
        same((n) => !!d.slot && n.slot === d.slot);
      if (j !== undefined) pair(i, j);
    });
  inParent();
  before.forEach((d, i) => {
    if (at(to, i) >= 0) return;
    let best = -1;
    let most = 0.5;
    after.forEach((n, j) => {
      if (at(from, j) >= 0 || n.tag !== d.tag) return;
      const o = overlap(d, n);
      if (o > most) [best, most] = [j, o];
    });
    if (best >= 0) pair(i, best);
  });
  inParent();
  return { to, from };
}

/** The length of a box along an axis that none of the boxes inside covers. */
function uncovered(
  /** @type {Drawn} */ box,
  /** @type {Drawn[]} */ inside,
  /** @type {"x" | "y"} */ start,
  /** @type {"w" | "h"} */ size,
) {
  const end = box[start] + box[size];
  let free = 0;
  let reached = box[start];
  for (const d of [...inside].sort((a, b) => a[start] - b[start])) {
    if (d[start] > reached) free += Math.min(d[start], end) - reached;
    reached = Math.min(end, Math.max(reached, d[start] + d[size]));
  }
  return free + end - reached;
}

const floats = (/** @type {Drawn} */ d) =>
  d.style["position"] === "absolute" || d.style["position"] === "fixed";

const AXES = /** @type {const} */ ([
  { start: "x", size: "w", cross: "y", span: "h", name: "width", room: "left" },
  {
    start: "y",
    size: "h",
    cross: "x",
    span: "w",
    name: "height",
    room: "above",
  },
]);

const byte = (/** @type {number} */ v) =>
  Math.max(0, Math.min(255, Math.round(v)));

/**
 * A computed value in one form: browsers write one colour as `rgba()` or as
 * `color(srgb ...)`, keep shadows nobody sees, and leave rests of a sum.
 * @param {string} value
 * @param {string} [prop] only a list of shadows loses those nobody sees
 */
export function oneForm(value, prop = "") {
  const one = value
    .replace(
      /\bcolor\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.e-]+))?\)/g,
      (_, r, g, b, a = "1") =>
        `rgba(${byte(r * 255)}, ${byte(g * 255)}, ${byte(b * 255)}, ${a})`,
    )
    .replace(/\brgba\((\d+), (\d+), (\d+), ([\d.e-]+)\)/g, (_, r, g, b, a) =>
      Number(a) < 0.005
        ? "transparent"
        : Number(a) > 0.995
          ? `rgb(${r}, ${g}, ${b})`
          : `rgba(${r}, ${g}, ${b}, ${Math.round(a * 100) / 100})`,
    )
    .replace(/\b(?:oklab|oklch|lab|lch|color)\([^()]* \/ 0\)/g, "transparent")
    .replace(/-?[\d.]+e-\d+px/g, "0px");
  if (!/shadow/i.test(prop)) return one;
  return one
    .split(/,\s*(?![^(]*\))/)
    .filter((shadow) => !shadow.includes("transparent"))
    .join(", ");
}

/**
 * Whether what `::before` or `::after` measures only follows from the size of
 * its element: by as much, by half of it, or in the same proportion.
 * @param {string} prop @param {string} was @param {string} is
 * @param {Drawn} d @param {Drawn} n
 */
function follows(prop, was, is, d, n) {
  const side = /^::\w+ (width|height|top|right|bottom|left)$/.exec(prop)?.[1];
  if (!side || !/^-?[\d.]+px$/.test(was) || !/^-?[\d.]+px$/.test(is))
    return false;
  const by = parseFloat(is) - parseFloat(was);
  const near = (/** @type {number} */ v) => Math.abs(by - v) <= 0.3;
  if (near(0)) return true;
  const size = /width|left|right/.test(side) ? "w" : "h";
  const grew = n[size] - d[size];
  if (Math.abs(grew) <= 0.1) return false;
  // A mark as long as its element grows with it; a thin one that got thicker
  // by as much does not.
  const long = !/width|height/.test(side) || parseFloat(was) >= d[size] / 2;
  return (
    (long && (near(grew) || near(grew / 2))) ||
    near((parseFloat(was) * grew) / d[size])
  );
}

/** Where a script or a style attribute may put an element. */
const PUT = /^css (top|right|bottom|left|transform|translate)$/;

const SIDES = {
  Color: ["Top", "Right", "Bottom", "Left"],
  Style: ["Top", "Right", "Bottom", "Left"],
  Width: ["Top", "Right", "Bottom", "Left"],
  Radius: ["TopLeft", "TopRight", "BottomRight", "BottomLeft"],
};

/** The properties behind one that `oneBorder` made. @param {string} prop */
const sidesOf = (prop) =>
  Object.entries(SIDES).flatMap(([what, sides]) =>
    prop === `border${what}` ? sides.map((s) => `border${s}${what}`) : [],
  );

/** The same change of a border on every side, said once. @param {Difference[]} changes */
function oneBorder(changes) {
  let out = changes;
  for (const [what, sides] of Object.entries(SIDES)) {
    const names = sides.map((s) => `border${s}${what}`);
    const hits = out.filter((c) => names.includes(c.prop));
    const said = hits.map((c) => c.text.slice(c.prop.length));
    if (hits.length < 4 || new Set(said).size > 1) continue;
    const prop = `border${what}`;
    out = [
      ...out.filter((c) => !hits.includes(c)),
      { prop, text: `${prop}${said[0]}` },
    ];
  }
  return out;
}

/**
 * The elements that changed by themselves.
 * @param {Drawn[]} before
 * @param {Drawn[]} after
 * @param {string[]} components
 * @param {{ view?: { before: number, after: number }, pairs?: ReturnType<typeof match> }} [opts]
 *   view: the window's height on each side, which the scan fits to the page
 * @returns {Cause[]}
 */
export function causes(
  before,
  after,
  components,
  { view, pairs = match(before, after) } = {},
) {
  const { to, from } = pairs;
  const kidsBefore = childrenOf(before);
  const kidsAfter = childrenOf(after);
  /** @type {Map<number, Difference[]>} what an element changed itself */
  const own = new Map();
  /** @type {Map<number, number[]>} the changed, new and gone inside an element; new ones as -1 - index */
  const inner = new Map();
  /** @type {Cause[]} */
  const out = [];
  const componentAt = (/** @type {number} */ i) => {
    if (i < 0) return componentOfSlots(at(after, -1 - i).slots, components);
    const n = at(to, i) < 0 ? null : at(after, at(to, i));
    return (
      (n && componentOfSlots(n.slots, components)) ??
      componentOfSlots(at(before, i).slots, components)
    );
  };
  const keyAt = (/** @type {number} */ i) =>
    i < 0 ? at(after, -1 - i).key : at(before, i).key;
  const grew = (/** @type {number} */ i, /** @type {"x"|"y"|"w"|"h"} */ s) =>
    i < 0 || at(to, i) < 0 ? 0 : at(after, at(to, i))[s] - at(before, i)[s];
  const add = (
    /** @type {number} */ i,
    /** @type {Difference[]} */ changes,
    /** @type {number | null} */ cause = null,
  ) => {
    const d = i < 0 ? at(after, -1 - i) : at(before, i);
    const component = componentAt(i);
    const marks = [d.slot, i < 0 ? "" : (after[at(to, i)]?.slot ?? "")];
    out.push({
      key: d.key,
      id: i < 0 ? `new ${d.key}` : String(i),
      a: i < 0 ? -1 : i,
      b: i < 0 ? -1 - i : at(to, i),
      slots: d.slots,
      component,
      ...(component && componentOfSlots(marks, components) !== component
        ? { inherited: true }
        : {}),
      changes,
      what: changes.map((c) => c.text),
      ...(cause === null
        ? {}
        : { from: { key: keyAt(cause), component: componentAt(cause) } }),
    });
  };
  const sizes = (/** @type {number} */ i) =>
    AXES.flatMap(({ size, name }) => {
      if (Math.abs(grew(i, size)) <= SIZE) return [];
      const text = `${name}: ${at(before, i)[size]} -> ${at(after, at(to, i))[size]}`;
      return [{ prop: name, text }];
    });

  before.forEach((d, i) => {
    if (at(to, i) < 0) return;
    const n = at(after, at(to, i));
    const changes = oneBorder(
      Object.keys({ ...d.style, ...n.style })
        .filter((p) => {
          // Put there in another way: where it stands is measured.
          if (PUT.test(p) && (d.placed || n.placed)) return false;
          const was = oneForm(d.style[p] ?? "", p);
          const is = oneForm(n.style[p] ?? "", p);
          if (was === is || [was, is].every((v) => !v || v === "0px"))
            return false;
          return !follows(p, was, is, d, n);
        })
        .map((p) => ({
          prop: p,
          text: `${p}: ${d.style[p] || "none"} -> ${n.style[p] || "none"}`,
        })),
    );
    if (d.text !== n.text)
      changes.push({ prop: "text", text: `text: "${d.text}" -> "${n.text}"` });
    if (changes.length) own.set(i, changes);
  });

  /** Tells every element around one that something inside it changed. */
  const tell = (/** @type {number} */ who, /** @type {number} */ around) => {
    for (let p = around; p >= 0; p = at(before, p).parent)
      inner.set(p, [...(inner.get(p) ?? []), who]);
  };
  for (const [i, changes] of own) {
    add(i, [...changes, ...sizes(i)]);
    tell(i, at(before, i).parent);
  }
  // What has no partner is said once, not again for everything inside it.
  before.forEach((d, i) => {
    if (at(to, i) >= 0 || (d.parent >= 0 && at(to, d.parent) < 0)) return;
    add(i, [{ prop: "gone", text: "is gone" }]);
    tell(i, d.parent);
  });
  after.forEach((n, j) => {
    if (at(from, j) >= 0 || (n.parent >= 0 && at(from, n.parent) < 0)) return;
    add(-1 - j, [{ prop: "new", text: "is new" }]);
    if (n.parent >= 0) tell(-1 - j, at(from, n.parent));
  });

  const moves = (/** @type {number} */ i) =>
    !!own.get(i)?.some((c) => !PAINT.test(c.prop));
  /** Fills the window down to its end, whose height the scan has set. */
  const fillsWindow = (/** @type {number} */ i) => {
    if (!view || at(to, i) < 0) return false;
    const d = at(before, i);
    const n = at(after, at(to, i));
    return (
      Math.abs(d.y - n.y) <= SIZE &&
      Math.abs(d.y + d.h - view.before) <= SIZE &&
      Math.abs(n.y + n.h - view.after) <= SIZE
    );
  };
  const flowBefore = (/** @type {number} */ i) =>
    at(kidsBefore, i).filter((k) => !floats(at(before, k)));
  const flowAfter = (/** @type {number} */ i) =>
    at(kidsAfter, at(to, i)).filter((k) => !floats(at(after, k)));

  /** @type {Set<number>} elements reported for their size alone */
  const grown = new Set();
  before.forEach((d, i) => {
    if (own.has(i) || at(to, i) < 0) return;
    for (const change of sizes(i)) {
      const p = d.parent;
      const inside = inner.get(i) ?? [];
      const kids = flowBefore(i);
      if (change.prop === "width") {
        // Widths come from outside: the outermost one speaks for the rest,
        // unless one inside changed itself and pushed it by as much.
        const by = grew(i, "w");
        if (p >= 0 && Math.abs(grew(p, "w")) > SIZE)
          if (Math.abs(grew(p, "w") - by) <= SIZE) continue;
        if (inside.some((k) => moves(k) && Math.abs(grew(k, "w") - by) <= SIZE))
          continue;
      } else {
        // Heights come from inside: explained when only the children grew and
        // the space around them stayed.
        if (fillsWindow(i)) continue;
        const next = flowAfter(i);
        const other =
          kids.filter((k) => at(to, k) < 0).length +
          next.filter((k) => at(from, k) < 0).length;
        const changed =
          other || kids.some((k) => Math.abs(grew(k, "h")) > SIZE);
        const space =
          uncovered(
            at(after, at(to, i)),
            next.map((k) => at(after, k)),
            "y",
            "h",
          ) -
          uncovered(
            d,
            kids.map((k) => at(before, k)),
            "y",
            "h",
          );
        const gap = parseFloat(d.style["gap"] ?? "") || 0;
        if (changed && Math.abs(space) <= SIZE + gap * other) continue;
      }
      const { size } = change.prop === "width" ? AXES[0] : AXES[1];
      const beside =
        p < 0
          ? undefined
          : at(kidsBefore, p).find(
              (k) => k !== i && Math.abs(grew(k, size) - grew(i, size)) <= SIZE,
            );
      const source =
        inside[0] ??
        kids.find((k) => Math.abs(grew(k, size)) > SIZE) ??
        (p >= 0 && (Math.abs(grew(p, "w")) > SIZE || own.has(p)) ? p : beside);
      grown.add(i);
      if (source === undefined) add(i, [change]);
      else {
        const where =
          inside.length || kids.includes(source) ? "inside" : "around";
        const text = `${change.text}, possibly from ${where}: ${keyAt(source)}`;
        add(i, [{ prop: change.prop, text }], source);
      }
    }
  });

  /** Whether one element is another or lies inside it. */
  const within = (/** @type {number} */ k, /** @type {number} */ i) => {
    let q = k;
    while (q > i) q = at(before, q).parent;
    return q === i;
  };

  // An element that moved though nothing measured explains how far.
  before.forEach((d, i) => {
    const p = d.parent;
    if (p < 0 || at(to, i) < 0 || at(to, p) < 0) return;
    if (at(after, at(to, i)).parent !== at(to, p)) return;
    if (moves(i) || moves(p) || grown.has(p)) return;
    const n = at(after, at(to, i));
    const kids = at(kidsBefore, p);
    if (
      kids.some(
        (k) => at(to, k) < 0 || own.get(k)?.some((c) => PLACE.test(c.prop)),
      ) ||
      at(kidsAfter, at(to, p)).some((k) => at(from, k) < 0)
    )
      return;
    const is = (/** @type {number} */ a, /** @type {number} */ b) =>
      Math.abs(a - b) <= SIZE;
    for (const { start, size, cross, span, room } of AXES) {
      const by = grew(i, start);
      if (floats(d)) {
        // Which box it hangs on is not known: any around it will do.
        let held = d.placed
          ? before.some((_, k) => !within(k, i) && is(grew(k, start), by))
          : is(by, 0) ||
            (start === "y" &&
              !!view &&
              is(by + grew(i, size), view.after - view.before));
        for (let q = p; q >= 0 && !held; q = at(before, q).parent) {
          const free = grew(q, size) - grew(i, size);
          const off = by - grew(q, start);
          held = is(off, 0) || is(off, free) || is(off, free / 2);
        }
        if (!held) {
          const text = `moved ${start === "x" ? "sideways" : "down"} by ${Math.round(by * 10) / 10}`;
          add(i, [{ prop: `moved ${start}`, text }]);
        }
        continue;
      }
      const flow = kids.filter((k) => k !== i && !floats(at(before, k)));
      const beside = flow.filter((k) => {
        const o = at(before, k);
        return (
          o[cross] < d[cross] + d[span] - 1 && d[cross] < o[cross] + o[span] - 1
        );
      });
      const parent = at(before, p);
      const parentNow = at(after, at(to, p));
      /** The space before it, on both sides, up to the last of some others. */
      const spaces = (/** @type {number[]} */ others) => {
        const prior = others.filter(
          (k) => at(before, k)[start] + at(before, k)[size] <= d[start] + 1,
        );
        const end = (/** @type {Drawn} */ o) => o[start] + o[size];
        return [
          d[start] -
            Math.max(parent[start], ...prior.map((k) => end(at(before, k)))),
          n[start] -
            Math.max(
              parentNow[start],
              ...prior.map((k) => end(at(after, at(to, k)))),
            ),
        ];
      };
      // Centred and end-aligned content moves by what its parent has left.
      const stretched = grew(p, size);
      const sum = [i, ...beside].reduce((s, k) => s + grew(k, size), 0);
      const free = [stretched - grew(i, size), stretched - sum];
      const atEnd =
        start === "x" ||
        !fillsWindow(p) ||
        is(parent[start] + parent[size], d[start] + d[size]);
      const held = [beside, flow].some((others) => {
        const [was = 0, now = 0] = spaces(others);
        return (
          is(now, was) ||
          (atEnd && free.some((f) => is(now - was, f) || is(now - was, f / 2)))
        );
      });
      if (held) continue;
      const [was = 0, now = 0] = spaces(beside);
      const round = (/** @type {number} */ v) => Math.round(v * 10) / 10;
      const prop = `space ${room}`;
      add(i, [{ prop, text: `${prop}: ${round(was)} -> ${round(now)}` }]);
    }
  });

  if (!out.length && view && Math.abs(view.before - view.after) > SIZE) {
    const text = `height: ${view.before} -> ${view.after}, and no element explains it`;
    out.push({
      key: "the page",
      id: "page",
      a: -1,
      b: -1,
      slots: [],
      component: null,
      changes: [{ prop: "height", text }],
      what: [text],
    });
  }
  return out;
}

/**
 * The causes without what already differs between two shots of the same side,
 * property by property.
 * @param {Cause[]} found
 * @param {Cause[]} noise the causes between those two shots
 * @returns {{ left: Cause[], dropped: Cause[] }}
 */
export function withoutNoise(found, noise) {
  /** @type {Map<string, Set<string>>} */
  const known = new Map();
  for (const c of noise)
    known.set(
      c.id,
      new Set([
        ...(known.get(c.id) ?? []),
        ...c.changes.flatMap(({ prop }) => [prop, ...sidesOf(prop)]),
      ]),
    );
  const part = (/** @type {boolean} */ isNoise) =>
    found.flatMap((c) => {
      const changes = c.changes.filter(
        (d) => (known.get(c.id)?.has(d.prop) ?? false) === isNoise,
      );
      return changes.length
        ? [{ ...c, changes, what: changes.map((d) => d.text) }]
        : [];
    });
  return { left: part(false), dropped: part(true) };
}

/**
 * Each cause with the looks that announce a change of its component (`by`),
 * or else those that may show there (`possibly`): a change of a shared part,
 * one of the element the difference may come from, or one of the component
 * around an element that has no mark of its own: that may be the app's own
 * content in a shell or a card. None: unannounced.
 * @param {Cause[]} found
 * @param {Announced[]} looks the looks that differ between the two sides
 * @param {(component: string) => boolean} [shared]
 * @returns {Finding[]}
 */
export const classify = (
  found,
  looks,
  shared = (name) => ANYWHERE.includes(name),
) =>
  found.map((c) => {
    const of = (/** @type {string | null | undefined} */ component) =>
      component
        ? looks
            .filter((l) =>
              l.components.some((n) => flat(n) === flat(component)),
            )
            .map((l) => l.id)
        : [];
    const by = c.inherited ? [] : of(c.component);
    const possibly = by.length
      ? []
      : [
          ...new Set([
            ...of(c.component),
            ...of(c.from?.component),
            ...looks.filter((l) => l.components.some(shared)).map((l) => l.id),
          ]),
        ];
    return { ...c, by, possibly };
  });

/**
 * The same finding on many pages once, the most frequent first.
 * @param {{ page: string, finding: Finding }[]} all
 */
export function grouped(all) {
  /** @type {Map<string, { by: string[], possibly: string[], component: string | null, what: string, count: number, pages: string[], example: string }>} */
  const out = new Map();
  for (const { page, finding } of all)
    for (const what of finding.what) {
      const id = `${finding.by}|${finding.possibly}|${finding.component}|${what}`;
      const g = out.get(id) ?? {
        by: finding.by,
        possibly: finding.possibly,
        component: finding.component,
        what,
        count: 0,
        pages: [],
        example: finding.at ? `${finding.key} (${finding.at})` : finding.key,
      };
      g.count++;
      if (!g.pages.includes(page)) g.pages.push(page);
      out.set(id, g);
    }
  return [...out.values()].sort((a, b) => b.count - a.count);
}

/**
 * The pixels of a PNG as browsers write them: 8 bit, RGB or RGBA.
 * @param {Buffer} file
 * @returns {Picture}
 */
export function readPng(file) {
  if (file.length < 33 || file.readUInt32BE(0) !== 0x89504e47)
    throw new Error("not a PNG");
  const width = file.readUInt32BE(16);
  const height = file.readUInt32BE(20);
  const bytes = { 2: 3, 6: 4 }[file.readUInt8(25)];
  if (file.readUInt8(24) !== 8 || !bytes || file.readUInt8(28))
    throw new Error("a kind of PNG the scan does not write");
  const parts = [];
  for (let p = 8; p + 8 <= file.length; p += 12 + file.readUInt32BE(p))
    if (file.toString("latin1", p + 4, p + 8) === "IDAT")
      parts.push(file.subarray(p + 8, p + 8 + file.readUInt32BE(p)));
  /** @type {any} bytes, read by index in the hot loop */
  const raw = inflateSync(Buffer.concat(parts));
  const row = width * bytes;
  if (raw.length !== (row + 1) * height) throw new Error("a cut off PNG");
  const pixels = new Uint32Array(width * height);
  /** @type {any} */
  let line = new Uint8Array(row);
  /** @type {any} */
  let above = new Uint8Array(row);
  for (let y = 0, r = 0, o = 0; y < height; y++) {
    const filter = raw[r++];
    for (let i = 0; i < row; i++) {
      const left = i < bytes ? 0 : line[i - bytes];
      const up = above[i];
      let guess = 0;
      if (filter === 1) guess = left;
      else if (filter === 2) guess = up;
      else if (filter === 3) guess = (left + up) >> 1;
      else if (filter === 4) {
        const corner = i < bytes ? 0 : above[i - bytes];
        const l = Math.abs(up - corner);
        const u = Math.abs(left - corner);
        const c = Math.abs(left + up - 2 * corner);
        guess = l <= u && l <= c ? left : u <= c ? up : corner;
      }
      line[i] = raw[r++] + guess;
    }
    for (let i = 0; i < row; i += bytes) {
      const alpha = bytes === 4 ? line[i + 3] : 255;
      pixels[o++] =
        line[i] | (line[i + 1] << 8) | (line[i + 2] << 16) | (alpha << 24);
    }
    [line, above] = [above, line];
  }
  return { width, height, pixels };
}

/** How far an element draws past its box: outer shadows and the outline. */
function reach(/** @type {Drawn} */ d) {
  const out = { l: 0, t: 0, r: 0, b: 0 };
  const most = (
    /** @type {number} */ l,
    /** @type {number} */ t,
    /** @type {number} */ r,
    /** @type {number} */ b,
  ) => {
    out.l = Math.max(out.l, Math.ceil(l));
    out.t = Math.max(out.t, Math.ceil(t));
    out.r = Math.max(out.r, Math.ceil(r));
    out.b = Math.max(out.b, Math.ceil(b));
  };
  for (const s of (d.style["boxShadow"] ?? "").split(/,(?![^(]*\))/)) {
    if (s.includes("inset")) continue;
    const [x = 0, y = 0, blur = 0, spread = 0] = [
      ...s.matchAll(/(-?[\d.]+)px/g),
    ].map((m) => Number(m[1]));
    const size = blur + spread;
    most(size - x, size - y, size + x, size + y);
  }
  const line =
    (parseFloat(d.style["outlineWidth"] ?? "") || 0) +
    (parseFloat(d.style["outlineOffset"] ?? "") || 0);
  most(line, line, line, line);
  // The sign of a list item stands before its box.
  if (d.style["listStyleType"])
    most(3 * (parseFloat(d.style["fontSize"] ?? "") || 16), 0, 0, 0);
  return out;
}

/** The pixels an element may draw on. @returns {Region} */
function regionOf(/** @type {Drawn} */ d, /** @type {number} */ scroll) {
  const o = reach(d);
  return {
    x0: Math.round(d.x) - o.l,
    y0: Math.round(d.y - scroll) - o.t,
    x1: Math.round(d.x + d.w) + o.r,
    y1: Math.round(d.y + d.h - scroll) + o.b,
  };
}

/**
 * The elements in the order a browser paints them: by stacking context and
 * z-index, then as they stand in the document.
 * @param {Drawn[]} list
 */
function paintOrder(list) {
  /** @type {number[][]} where each element is painted, compared part by part */
  const own = [];
  /** @type {number[][]} what the z-index of an element inside counts from */
  const context = [];
  /** @type {number[][]} what an element without a position is painted with */
  const flow = [];
  list.forEach((d, i) => {
    const p = d.parent;
    const around = p < 0 ? [] : at(context, p);
    const position = d.style["position"] ?? "static";
    const z = parseInt(d.style["zIndex"] ?? "", 10);
    const layered =
      !Number.isNaN(z) &&
      (position !== "static" ||
        (p >= 0 && /flex|grid/.test(at(list, p).style["display"] ?? "")));
    // The ground of `html`, and of `body` where `html` has none, lies under all.
    const ground =
      p < 0 ||
      (d.tag === "body" &&
        !at(list, p).style["backgroundColor"] &&
        !at(list, p).style["backgroundImage"]);
    if (ground) {
      own.push([-Infinity, i]);
      context.push([]);
      flow.push([]);
    } else if (d.top) {
      own.push([Infinity, i]);
      context.push(at(own, i));
      flow.push(at(own, i));
    } else if (
      layered ||
      d.stacks ||
      position === "fixed" ||
      position === "sticky"
    ) {
      const level = !layered || z === 0 ? 0.5 : z;
      own.push([...around, level, i]);
      context.push(at(own, i));
      flow.push(at(own, i));
    } else if (position !== "static") {
      own.push([...around, 0.5, i]);
      context.push(around);
      flow.push(at(own, i));
    } else {
      own.push([...at(flow, p), 0, i]);
      context.push(around);
      flow.push(at(flow, p));
    }
  });
  return list
    .map((_, i) => i)
    .sort((i, j) => {
      const a = at(own, i);
      const b = at(own, j);
      for (let k = 0; k < Math.min(a.length, b.length); k++)
        if (at(a, k) !== at(b, k)) return at(a, k) - at(b, k);
      return a.length - b.length;
    });
}

/**
 * The part of the picture each element can show in: what a box around it
 * cuts off (`overflow`) is not there.
 * @param {Drawn[]} list
 * @param {number} scroll
 * @returns {Region[]}
 */
function windowsOf(list, scroll) {
  const all = { x0: -Infinity, y0: -Infinity, x1: Infinity, y1: Infinity };
  /** @type {Region[]} */
  const own = [];
  /** @type {Region[]} what an element leaves to those inside */
  const inside = [];
  for (const d of list) {
    const position = d.style["position"] ?? "static";
    let p = d.parent;
    if (position === "absolute")
      while (
        p >= 0 &&
        !at(list, p).stacks &&
        (at(list, p).style["position"] ?? "static") === "static"
      )
        p = at(list, p).parent;
    const mine =
      p < 0 || d.top || position === "fixed" ? { ...all } : at(inside, p);
    own.push(mine);
    const cuts = (/** @type {string} */ o) =>
      !["html", "body"].includes(d.tag) &&
      (d.style[o] ?? "visible") !== "visible";
    inside.push({
      x0: cuts("overflowX") ? Math.max(mine.x0, Math.round(d.x)) : mine.x0,
      x1: cuts("overflowX")
        ? Math.min(mine.x1, Math.round(d.x + d.w))
        : mine.x1,
      y0: cuts("overflowY")
        ? Math.max(mine.y0, Math.round(d.y - scroll))
        : mine.y0,
      y1: cuts("overflowY")
        ? Math.min(mine.y1, Math.round(d.y + d.h - scroll))
        : mine.y1,
    });
  }
  return own;
}

/** Whether an element hides what lies under its box; a picture counts as one that does. @param {Drawn} d */
const opaque = (d) => {
  const ground = d.style["backgroundColor"] ?? "";
  const full =
    /^(img|canvas|video|iframe)$/.test(d.tag) ||
    (!!ground && !/rgba|\/|transparent/.test(ground));
  return full && !d.style["opacity"] && !d.style["clipPath"];
};

/** The widest corner of an element. @param {Drawn} d */
const cornerOf = (d) =>
  Math.max(
    0,
    ...Object.entries(d.style)
      .filter(([p]) => /^border.*Radius$/.test(p))
      .map(([, v]) => parseFloat(v) || 0),
  );

/** How far its own lines reach into an element. @param {Drawn} d */
function lineOf(d) {
  let most = 0;
  for (const side of SIDES.Width)
    most = Math.max(most, parseFloat(d.style[`border${side}Width`] ?? "") || 0);
  for (const shadow of (d.style["boxShadow"] ?? "").split(/,(?![^(]*\))/)) {
    if (!shadow.includes("inset") || /rgba\(0, 0, 0, 0\)/.test(shadow))
      continue;
    const sizes = [...shadow.matchAll(/(-?[\d.]+)px/g)].map((m) =>
      Math.abs(Number(m[1])),
    );
    most = Math.max(
      most,
      (sizes[2] ?? 0) +
        (sizes[3] ?? 0) +
        Math.max(sizes[0] ?? 0, sizes[1] ?? 0),
    );
  }
  return Math.ceil(most) + 1;
}

/**
 * Which changed element each pixel may show through what lies over it: the
 * whole of one whose ground, opacity or the like changed, the lines of one
 * whose border did, and what lies around it too when a shadow or an outline
 * did. An opaque box over it hides it again. Where a line or a shadow of
 * element `k` lies over other things, the value is `-2 - k`.
 * @param {Drawn[]} list
 * @param {Region[]} regions
 * @param {Picture} pic
 * @param {number} scroll
 * @param {Map<number, "whole" | "lines" | "around">} changed
 */
function changedUnder(list, regions, { width, height }, scroll, changed) {
  const under = new Int32Array(width * height).fill(-1);
  if (!changed.size) return under;
  const windows = windowsOf(list, scroll);
  const fill = (
    /** @type {Region} */ r,
    /** @type {Region} */ w,
    /** @type {number} */ value,
    /** @type {(y: number) => [number, number] | null} */ gap,
    /** @type {(y: number) => number} */ inset = () => 0,
  ) => {
    const x0 = Math.min(width, Math.max(0, r.x0, w.x0));
    const x1 = Math.min(width, Math.max(0, Math.min(r.x1, w.x1)));
    for (
      let y = Math.max(0, r.y0, w.y0);
      y < Math.min(height, r.y1, w.y1);
      y++
    ) {
      const row = y * width;
      const from = Math.max(x0, Math.min(x1, r.x0 + inset(y)));
      const to = Math.min(x1, Math.max(from, r.x1 - inset(y)));
      const hole = gap(y);
      if (!hole || hole[1] <= hole[0]) under.fill(value, row + from, row + to);
      else {
        under.fill(
          value,
          row + from,
          row + Math.max(from, Math.min(to, hole[0])),
        );
        under.fill(
          value,
          row + Math.min(to, Math.max(from, hole[1])),
          row + to,
        );
      }
    }
  };
  for (const i of paintOrder(list)) {
    const d = at(list, i);
    const box = {
      x0: Math.round(d.x),
      y0: Math.round(d.y - scroll),
      x1: Math.round(d.x + d.w),
      y1: Math.round(d.y + d.h - scroll),
    };
    const corner = Math.min(cornerOf(d), d.w / 2, d.h / 2);
    if (opaque(d) && d.draws !== false)
      fill(
        box,
        at(windows, i),
        -1,
        () => null,
        (y) =>
          y < box.y0 + corner || y >= box.y1 - corner ? Math.ceil(corner) : 0,
      );
    const how = changed.get(i);
    if (!how) continue;
    if (how !== "lines")
      fill(at(regions, i), at(windows, i), -2 - i, (y) =>
        y >= box.y0 && y < box.y1 ? [box.x0, box.x1] : null,
      );
    const line = lineOf(d);
    // How far the inner edge of the line has come in at a height: a round
    // corner's line is a ring, and what stands inside it is not the line's.
    const inner = (/** @type {number} */ y) => {
      const deep = Math.min(y - box.y0, box.y1 - 1 - y);
      if (deep >= corner) return line;
      const r = corner - line;
      const up = corner - deep - 0.5;
      return up >= r ? Infinity : corner - Math.sqrt(r * r - up * up) + 1;
    };
    // A line that fills its box, such as a wide inset shadow, lies over all.
    const all = how !== "whole" && line * 2 >= Math.min(d.w, d.h);
    fill(box, at(windows, i), all ? -2 - i : i, (y) => {
      if (how === "whole" || y < box.y0 + line || y >= box.y1 - line)
        return null;
      const x = Math.ceil(inner(y));
      return x < d.w / 2 ? [box.x0 + x, box.x1 - x] : null;
    });
  }
  return under;
}

/**
 * Which element each pixel shows: the last one painted there; -1 is the page
 * itself.
 * @param {Drawn[]} list
 * @param {Region[]} regions
 * @param {Picture} pic
 * @param {number} scroll
 */
function ownersOf(list, regions, { width, height }, scroll) {
  const owner = new Int32Array(width * height).fill(-1);
  const windows = windowsOf(list, scroll);
  for (const i of paintOrder(list)) {
    if (at(list, i).draws === false) continue;
    const r = at(regions, i);
    const w = at(windows, i);
    const from = Math.min(width, Math.max(0, r.x0, w.x0));
    const end = Math.min(width, Math.max(0, Math.min(r.x1, w.x1)));
    if (end <= from) continue;
    const last = Math.min(height, r.y1, w.y1);
    for (let y = Math.max(0, r.y0, w.y0); y < last; y++)
      owner.fill(i, y * width + from, y * width + end);
  }
  return owner;
}

/**
 * Where the pictures of two pages differ, element by element: each pixel an
 * element shows before is looked up at the element's new place. One that has
 * a new size is held at its start, its middle and its end. Pixels another
 * element covers on one side are that element's.
 * @param {{ list: Drawn[], picture: Picture, scroll?: number }} before
 * @param {{ list: Drawn[], picture: Picture, scroll?: number }} after
 * @param {number[]} to the partners
 * @param {(i: number, x: number, y: number, dx: number, dy: number) => boolean} [skip]
 * @returns {Map<number, Region>} by index before, -1 for the page itself
 */
export function pictureDiff(before, after, to, skip = () => false) {
  const a = before.picture;
  const b = after.picture;
  const boxA = before.list.map((d) => regionOf(d, before.scroll ?? 0));
  const boxB = after.list.map((d) => regionOf(d, after.scroll ?? 0));
  const ownA = ownersOf(before.list, boxA, a, before.scroll ?? 0);
  const ownB = ownersOf(after.list, boxB, b, after.scroll ?? 0);
  const page = (/** @type {Picture} */ p) => ({
    x0: 0,
    y0: 0,
    x1: p.width,
    y1: p.height,
  });
  /** @type {Map<number, Region>} */
  const out = new Map();
  const like = (/** @type {number} */ p, /** @type {number} */ q) => {
    const v = a.pixels[p] ?? 0;
    const w = b.pixels[q] ?? 0;
    return (
      v === w ||
      (Math.abs((v & 255) - (w & 255)) <= STEP &&
        Math.abs(((v >> 8) & 255) - ((w >> 8) & 255)) <= STEP &&
        Math.abs(((v >> 16) & 255) - ((w >> 16) & 255)) <= STEP &&
        Math.abs((v >>> 24) - (w >>> 24)) <= STEP)
    );
  };

  /**
   * Whether one pixel lies between the colours around the other, both ways,
   * and off by no more than a third of their contrast: the edge of a curve or
   * a letter that is smoothed a little differently. A line that got thicker,
   * moved or went away changes by the whole contrast.
   * @param {number} p @param {number} q
   */
  const smoothed = (p, q) => {
    const between = (
      /** @type {number} */ v,
      /** @type {Picture} */ pic,
      /** @type {number} */ at0,
    ) => {
      for (const shift of [0, 8, 16]) {
        let low = 255;
        let high = 0;
        for (let y = -1; y <= 1; y++)
          for (let x = -1; x <= 1; x++) {
            const c = pic.pixels[at0 + y * pic.width + x];
            if (c === undefined) continue;
            low = Math.min(low, (c >> shift) & 255);
            high = Math.max(high, (c >> shift) & 255);
          }
        const own = (v >> shift) & 255;
        if (own < low - STEP || own > high + STEP) return false;
        const off = Math.abs(own - (((pic.pixels[at0] ?? 0) >> shift) & 255));
        if (off > Math.max(STEP, (high - low) / 3)) return false;
      }
      return true;
    };
    return between(a.pixels[p] ?? 0, b, q) && between(b.pixels[q] ?? 0, a, p);
  };

  const look = (
    /** @type {number} */ i,
    /** @type {number} */ j,
    /** @type {Region} */ r,
    /** @type {number[]} */ xs,
    /** @type {number[]} */ ys,
  ) => {
    /** @type {Region | null} */
    let region = null;
    const d = i < 0 ? null : at(before.list, i);
    const box = {
      x0: d ? Math.round(d.x) : -Infinity,
      x1: d ? Math.round(d.x + d.w) : Infinity,
      y0: d ? Math.round(d.y - (before.scroll ?? 0)) : -Infinity,
      y1: d ? Math.round(d.y + d.h - (before.scroll ?? 0)) : Infinity,
    };
    const moved = [...xs, ...ys].some((v) => v !== 0);
    for (let y = Math.max(0, r.y0); y < Math.min(a.height, r.y1); y++)
      for (let x = Math.max(0, r.x0); x < Math.min(a.width, r.x1); x++) {
        const p = y * a.width + x;
        if (ownA[p] !== i) continue;
        // The shadow of something that moved lies on something else now.
        if (moved && (x < box.x0 || x >= box.x1 || y < box.y0 || y >= box.y1))
          continue;
        let seen = false;
        let same = false;
        for (const dy of ys) {
          if (same || y + dy < 0 || y + dy >= b.height) continue;
          for (const dx of xs) {
            if (x + dx < 0 || x + dx >= b.width) continue;
            const q = (y + dy) * b.width + x + dx;
            if (ownB[q] !== j) continue;
            seen = true;
            if (like(p, q) || smoothed(p, q)) {
              same = true;
              break;
            }
          }
        }
        if (!seen || same || skip(i, x, y, xs[0] ?? 0, ys[0] ?? 0)) continue;
        if (!region) region = { x0: x, y0: y, x1: x + 1, y1: y + 1 };
        region.x0 = Math.min(region.x0, x);
        region.x1 = Math.max(region.x1, x + 1);
        region.y1 = y + 1;
      }
    return region;
  };

  const shifts = (/** @type {number} */ s, /** @type {number} */ e) => [
    ...new Set([s, e, Math.floor((s + e) / 2), Math.ceil((s + e) / 2)]),
  ];
  const part = (/** @type {number} */ v) => Math.abs(v - Math.round(v)) > 0.05;
  for (let i = -1; i < before.list.length; i++) {
    const j = i < 0 ? -1 : at(to, i);
    if (i >= 0 && (j < 0 || at(before.list, i).draws === false)) continue;
    const r = i < 0 ? page(a) : at(boxA, i);
    const n = i < 0 ? r : at(boxB, j);
    const xs = shifts(n.x0 - r.x0, n.x1 - r.x1);
    const ys = shifts(n.y0 - r.y0, n.y1 - r.y1);
    let region = look(i, j, r, xs, ys);
    // Moved by a part of a pixel, its content may snap one pixel further.
    if (
      region &&
      i >= 0 &&
      (part(at(after.list, j).x - at(before.list, i).x) ||
        part(at(after.list, j).y - at(before.list, i).y))
    )
      for (const [dx, dy] of [
        [0, 1],
        [0, -1],
        [1, 0],
        [-1, 0],
      ]) {
        const again = look(
          i,
          j,
          r,
          xs.map((v) => v + Number(dx)),
          ys.map((v) => v + Number(dy)),
        );
        if (!again) region = null;
        if (!region) break;
      }
    if (region) out.set(i, region);
  }
  return out;
}

/**
 * What only the pictures show. Pixels of a cause are explained by it; so are
 * those that show a changed one through what lies over it (changedUnder).
 * Where that is its ground, its opacity or a shadow on its neighbours,
 * `unchecked` names it, because no picture can tell more there.
 * @param {{ list: Drawn[], picture: Picture, scroll?: number }} before
 * @param {{ list: Drawn[], picture: Picture, scroll?: number }} after
 * @param {number[]} to the partners
 * @param {Cause[]} found every cause, noise included
 * @param {string[]} components
 * @param {Map<number, Region>} [noise] where two shots of one side differ
 * @returns {{ found: Cause[], unchecked: string[] }}
 */
export function pictureCauses(
  before,
  after,
  to,
  found,
  components,
  noise = new Map(),
) {
  // A cause that only sits elsewhere must still look the same there.
  const known = new Set(
    found
      .filter((c) => c.a >= 0 && c.changes.some((d) => !MOVED.test(d.prop)))
      .map((c) => c.a),
  );
  const has = (/** @type {number} */ i, /** @type {RegExp} */ prop) =>
    found.some((c) => c.a === i && c.changes.some((d) => prop.test(d.prop)));
  /** @param {(c: Cause) => number} side */
  const changed = (side) =>
    new Map(
      [...known].flatMap((i) => {
        const c = found.find((f) => f.a === i);
        const how = has(i, THROUGH)
          ? "whole"
          : has(i, AROUND)
            ? "around"
            : has(i, LINE)
              ? "lines"
              : null;
        const k = c ? side(c) : -1;
        return how && k >= 0
          ? [/** @type {[number, NonNullable<typeof how>]} */ ([k, how])]
          : [];
      }),
    );
  const under = (
    /** @type {typeof before} */ page,
    /** @type {(c: Cause) => number} */ side,
  ) => {
    const scroll = page.scroll ?? 0;
    const regions = page.list.map((d) => regionOf(d, scroll));
    return changedUnder(
      page.list,
      regions,
      page.picture,
      scroll,
      changed(side),
    );
  };
  const underA = under(before, (c) => c.a);
  const underB = under(after, (c) => c.b);
  const keyA = (/** @type {number} */ k) => at(before.list, k).key;
  const back = new Map(to.flatMap((j, i) => (j < 0 ? [] : [[j, i]])));
  const skip = (
    /** @type {number} */ i,
    /** @type {number} */ x,
    /** @type {number} */ y,
    /** @type {number} */ dx,
    /** @type {number} */ dy,
  ) => {
    const n = noise.get(i);
    if (n && x >= n.x0 && x < n.x1 && y >= n.y0 && y < n.y1) return true;
    const { width, height } = after.picture;
    let k = underA[y * before.picture.width + x] ?? -1;
    let around = k < -1;
    if (around) k = -2 - k;
    else if (
      k < 0 &&
      x + dx >= 0 &&
      x + dx < width &&
      y + dy >= 0 &&
      y + dy < height
    ) {
      const n = underB[(y + dy) * width + x + dx] ?? -1;
      around = n < -1;
      k = n === -1 ? -1 : (back.get(around ? -2 - n : n) ?? -1);
    }
    if (k < 0) return false;
    if (k !== i && (around || has(k, THROUGH)) && !known.has(i))
      unchecked.add(keyA(k));
    return true;
  };
  /** @type {Cause[]} */
  const out = [];
  /** @type {Set<string>} */
  const unchecked = new Set();
  for (const [i, r] of pictureDiff(before, after, to, skip)) {
    if (known.has(i)) continue;
    const d = i < 0 ? null : at(before.list, i);
    const text = "the picture differs, and no measured fact does";
    out.push({
      key: d?.key ?? "the page, outside every element",
      id: `picture ${i}`,
      a: i,
      b: i < 0 ? -1 : at(to, i),
      slots: d?.slots ?? [],
      component: d ? componentOfSlots(d.slots, components) : null,
      changes: [{ prop: "picture", text }],
      what: [text],
      at: `${r.x1 - r.x0} x ${r.y1 - r.y0} px at ${r.x0},${r.y0} before`,
    });
  }
  return { found: out, unchecked: [...unchecked] };
}
