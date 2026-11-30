// Forced states for the variants × states matrix and the static rest | hover
// pairs. A cell cannot really be hovered, so the component's OWN :hover /
// :active / :focus-visible rules are cloned once from the live stylesheet and
// re-scoped under [data-force-state="…"]. What a cell paints is therefore
// exactly the CSS the kit ships, not a re-drawing of it.
//
// The clone REPLACES the pseudo-class with an equivalent condition instead of
// cutting it out, so it stays valid wherever the pseudo sits: `.a:hover`,
// `:is(:hover, [data-hovered])`, `:has(:focus-visible)`. Each rule goes in
// through insertRule on its own, so one selector the engine refuses costs that
// rule only, never the ones after it (a single unclosed paren in a joined
// textContent swallowed 176 of 210 rules).

export type ForcedState = "hover" | "pressed" | "focus";

/** Hover and pressed reach the whole cell (a pointer over a component hovers
 *  the component and its parts). Focus is one element: the cell's focus
 *  target, marked with data-force-target (see markFocusTarget). */
const REPLACE: Record<string, string> = {
  ":hover": ':is([data-force-state="hover"] *)',
  ":active": ':is([data-force-state="pressed"] *)',
  ":focus-visible": ':is([data-force-state="focus"] [data-force-target])',
  ":focus-within":
    ':is([data-force-state="focus"] [data-force-target], [data-force-state="focus"] :has([data-force-target]))',
};
const PSEUDOS = Object.keys(REPLACE);

/** Replace every whole-token occurrence of the forced pseudo-classes in a
 *  selector. Returns null when the selector has none, or has one inside
 *  :not() (a "not hovered" rule already paints the rest cell; cloning it
 *  unlayered would only reorder the cascade). */
export function forceSelector(sel: string): string | null {
  let out = "";
  let changed = false;
  let i = 0;
  // The functional pseudo each open paren belongs to.
  const stack: string[] = [];
  while (i < sel.length) {
    const ch = sel[i];
    if (ch === '"' || ch === "'") {
      const end = sel.indexOf(ch, i + 1);
      const j = end < 0 ? sel.length : end + 1;
      out += sel.slice(i, j);
      i = j;
      continue;
    }
    if (ch === "\\") {
      out += sel.slice(i, i + 2);
      i += 2;
      continue;
    }
    if (ch === "(") {
      stack.push(/:([\w-]+)$/.exec(out)?.[1] ?? "");
      out += ch;
      i++;
      continue;
    }
    if (ch === ")") {
      stack.pop();
      out += ch;
      i++;
      continue;
    }
    if (ch === ":" && sel[i + 1] !== ":") {
      const tok = /^:[\w-]+/.exec(sel.slice(i))?.[0] ?? ":";
      if (PSEUDOS.includes(tok) && sel[i + tok.length] !== "(") {
        if (stack.includes("not")) return null;
        out += REPLACE[tok];
        changed = true;
      } else {
        out += tok;
      }
      i += tok.length;
      continue;
    }
    if (ch === ":") {
      // A pseudo-element: copy "::name" whole.
      const tok = /^::[\w-]+/.exec(sel.slice(i))?.[0] ?? "::";
      out += tok;
      i += tok.length;
      continue;
    }
    out += ch;
    i++;
  }
  return changed ? out : null;
}

/** `&:hover` under `.a, .b` → `:is(.a, .b):hover`; a nested selector with no
 *  `&` is a descendant of its parent. */
export function resolveNested(own: string, parent: string): string {
  const p = parent.includes(",") ? `:is(${parent})` : parent;
  return own.includes("&") ? own.split("&").join(p) : `${p} ${own}`;
}

type Wrap = (body: string) => string;

function push(sel: string, css: string, wrap: Wrap, out: string[]) {
  const forced = forceSelector(sel);
  if (forced && css) out.push(wrap(`${forced} { ${css} }`));
}

/** The parts of a CSSOM rule the walk reads. Duck-typed, so the walk runs
 *  on the browser's rules and on plain objects in a unit test alike. */
export interface RuleLike {
  cssText?: string;
  selectorText?: string;
  style?: { cssText: string };
  conditionText?: string;
  name?: string;
  cssRules?: ArrayLike<RuleLike> | null;
}

const at = (r: RuleLike, kw: string) =>
  (r.cssText ?? "").trimStart().startsWith(kw);

/** Walk a rule list. `wrap` re-applies the enclosing at-rules (media,
 *  supports, container, layer) so a forced rule keeps its conditions and its
 *  place in the cascade, except `@media (hover: hover)`: a forced hover is a
 *  hover by definition. A layered rule stays in its layer (unlayered,
 *  a base `:focus-visible` ring beat the `outline-none` utility the real
 *  component wears, so the Focus column drew a ring the app never shows).
 *  Nested rules (dev builds keep CSS nesting) resolve against their parent
 *  selector. */
function walk(
  rules: ArrayLike<RuleLike>,
  wrap: Wrap,
  parent: string | null,
  out: string[],
) {
  for (const r of Array.from(rules)) {
    if (r.selectorText !== undefined && r.style) {
      const full = parent
        ? resolveNested(r.selectorText, parent)
        : r.selectorText;
      push(full, r.style.cssText, wrap, out);
      if (r.cssRules?.length) walk(r.cssRules, wrap, full, out);
    } else if (at(r, "@media") && r.cssRules) {
      const cond = r.conditionText ?? "";
      const inner: Wrap = /^\(\s*hover\s*:\s*hover\s*\)$/.test(cond.trim())
        ? wrap
        : (b) => wrap(`@media ${cond} { ${b} }`);
      walk(r.cssRules, inner, parent, out);
    } else if (at(r, "@supports") && r.cssRules) {
      const cond = r.conditionText ?? "";
      walk(r.cssRules, (b) => wrap(`@supports ${cond} { ${b} }`), parent, out);
    } else if (at(r, "@container") && r.cssRules) {
      // conditionText holds the size query; the container's name leads it.
      const head = (r.cssText ?? "")
        .slice(0, (r.cssText ?? "").indexOf("{"))
        .trim();
      walk(r.cssRules, (b) => wrap(`${head} { ${b} }`), parent, out);
    } else if (at(r, "@layer") && r.cssRules) {
      // A later block with the same name joins that layer, so the clone
      // keeps the layer's precedence and wins ties by order.
      const name = r.name ?? "";
      walk(
        r.cssRules,
        (b) => wrap(name ? `@layer ${name} { ${b} }` : `@layer { ${b} }`),
        parent,
        out,
      );
    } else if (parent && r.style && !r.cssRules) {
      // CSSNestedDeclarations: bare declarations inside a nested at-rule.
      push(parent, r.style.cssText, wrap, out);
    } else if (r.cssRules) {
      // Any other grouping rule: its contents, under the same wraps.
      walk(r.cssRules, wrap, parent, out);
    }
  }
}

/** Every forced rule the live sheets yield, as CSS text (exported for tests). */
export function collectForcedRules(
  sheets: Iterable<{ cssRules: ArrayLike<RuleLike> }>,
): string[] {
  const out: string[] = [];
  for (const s of sheets) {
    try {
      walk(s.cssRules, (b) => b, null, out);
    } catch {
      /* cross-origin: none here */
    }
  }
  return out;
}

let sheetEl: HTMLStyleElement | null = null;
let users = 0;

/** Installs the forced-state sheet on the first call and keeps it enabled while
 *  at least one user (Matrix, DuoShift, Motion) is mounted. Returns the release
 *  function, so `onMount(installForcedStates)` disables the sheet again when
 *  the last user goes away. A disabled sheet costs nothing: the sheet's
 *  `:has([data-force-target])` branch otherwise made the wall (reached from a
 *  component page) restyle far more than it should (14 long tasks). */
export function installForcedStates(): () => void {
  if (typeof document === "undefined") return () => {};
  users++;
  if (!sheetEl) {
    const out = collectForcedRules(Array.from(document.styleSheets));
    const el = document.createElement("style");
    document.head.appendChild(el);
    const sheet = el.sheet!;
    let ok = 0;
    for (const rule of out) {
      try {
        sheet.insertRule(rule, sheet.cssRules.length);
        ok++;
      } catch {
        /* this engine refuses the selector: drop this rule, keep the rest */
      }
    }
    el.setAttribute("data-sc-forced-states", String(ok));
    el.setAttribute("data-sc-forced-candidates", String(out.length));
    sheetEl = el;
  }
  sheetEl.sheet!.disabled = false;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    users--;
    if (users <= 0 && sheetEl?.sheet) sheetEl.sheet.disabled = true;
  };
}

/** The element a forced focus paints: the selected tab or radio when there is
 *  one, else the first focusable element. A spec can name its own. */
const FOCUS_FIRST =
  '[role="tab"][aria-selected="true"], [role="radio"][aria-checked="true"], [role="tab"][data-state="active"], [role="radio"][data-state="checked"]';
const FOCUSABLE =
  'button, a[href], input:not([type="hidden"]), select, textarea, [role="tab"], [role="radio"], [role="checkbox"], [role="switch"], [tabindex]:not([tabindex="-1"])';

export function markFocusTarget(node: HTMLElement, selector?: string) {
  const mark = (sel?: string) => {
    node
      .querySelectorAll("[data-force-target]")
      .forEach((n) => n.removeAttribute("data-force-target"));
    if (node.getAttribute("data-force-state") !== "focus") return;
    const el =
      (sel ? node.querySelector(sel) : null) ??
      node.querySelector(FOCUS_FIRST) ??
      node.querySelector(FOCUSABLE) ??
      node.firstElementChild;
    el?.setAttribute("data-force-target", "");
  };
  // Specimens mount their parts a tick later (portals, bits-ui roots).
  mark(selector);
  const raf = requestAnimationFrame(() => mark(selector));
  return {
    update: (s?: string) => mark(s),
    destroy: () => cancelAnimationFrame(raf),
  };
}
