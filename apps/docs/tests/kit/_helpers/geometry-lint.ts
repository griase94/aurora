/**
 * The geometry lint: what an eye sees at once and no assertion asked for.
 *
 * `lintGeometry` runs inside a page and reads the finished layout: boxes, line
 * boxes, what lies on top of what. It knows no component, so a new one is
 * covered the day its first story exists. geometry-lint.spec.ts runs it over
 * every story at six widths in both themes; geometry-lint-rules.spec.ts proves
 * each rule on a small page that breaks it and one that keeps it.
 *
 * It reads the story's own document. The framed copies of a Stage are iframes
 * of stories the sweep opens by themselves; a shadow root is not entered.
 *
 * It is serialised into the page: self-contained, no imports, no closures.
 */

/** The rules, each with the sentence a failure prints. */
export const GEOMETRY_RULES = {
  "glyph-centre": "a glyph stands off the centre of its tile or button",
  "glyph-line": "a glyph stands off the line of the text beside it",
  "text-centre": "a short text stands off the centre of its tile",
  "empty-control": "a control shows neither words nor a glyph",
  "touch-target": "a touch target is under 44 px",
  "page-overflow": "the page scrolls sideways",
  spill: "content sticks out of the surface it stands on",
  "letter-column": "a word runs down the page letter by letter",
  "text-clip": "text is cut without an ellipsis or a title",
  "figure-cut": "an amount is cut; a cut amount is a wrong amount",
  covered: "a control lies under something else, a tap hits the wrong thing",
  "pinned-ground": "text can be read through a pinned bar",
  "pinned-gap": "rows go by in a gap above a pinned bar",
  "row-fill": "a control in a stacked form ends before its column does",
  "row-height": "neighbours in one row differ in height",
  "row-line": "neighbours of one height stand on different lines",
  contrast: "text or a control's glyph is too close to its ground",
  typeface: "text stands in another typeface than its page",
} as const;
export type GeometryRule = keyof typeof GEOMETRY_RULES;

/**
 * Rules whose finding has no `size`: the fault is there or it is not. An
 * excuse for any other rule says how large a fault it covers (`max`).
 */
export const UNSIZED_RULES: readonly GeometryRule[] = [
  "empty-control",
  "covered",
  "typeface",
];

export type GeometryFinding = {
  rule: GeometryRule;
  /** The faulty part by its markup: the slots around it, its tag, its role. */
  part: string;
  /** The words it says, cut to 32 characters; empty for a part without any. */
  name: string;
  /** What was measured. */
  detail: string;
  /** How far from right it is, larger is worse; none for {@link UNSIZED_RULES}. */
  size?: number;
  /** Its box on the page, for a picture. */
  box: { x: number; y: number; width: number; height: number };
};

export type GeometryOptions = {
  /** A finger is the pointer: the touch target rule runs. */
  touch: boolean;
  /** Only these rules; omitted: all. */
  only?: GeometryRule[];
};

export const lintGeometry = async ({
  touch,
  only,
}: GeometryOptions): Promise<GeometryFinding[]> => {
  const seen = new Map<string, GeometryFinding>();
  const wants = (rule: GeometryRule) => !only || only.includes(rule);
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;

  // A Don't shows its mistake on purpose. A skip link waits off the page.
  const EXEMPT = "[data-kit-dont], [data-kit-dont] *";
  const CONTROL =
    "button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [role=checkbox], [role=radio], [role=switch], [role=tab], [role=menuitem], [role=menuitemradio], [role=menuitemcheckbox], [role=option], [role=link], [role=combobox]";
  /** The drawn frame around a native field; it forwards a press to the field. */
  const FRAME =
    '[data-slot="input"], [data-slot="textarea"], [data-slot="number-field"], [data-slot="smart-shell"], [data-slot="date-field"], [data-slot="money-field"], [data-slot="search-field"], [data-slot="select"], [data-slot="combobox-trigger"]';

  const styles = new Map<Element, CSSStyleDeclaration>();
  const css = (el: Element) => {
    let s = styles.get(el);
    if (!s) styles.set(el, (s = getComputedStyle(el)));
    return s;
  };
  const rect = (el: Element) => el.getBoundingClientRect();
  const round = (n: number) => Math.round(n * 10) / 10;
  const shownCache = new Map<Element, boolean>();
  const shown = (el: Element): boolean => {
    let v = shownCache.get(el);
    if (v === undefined) {
      v =
        el.getClientRects().length > 0 &&
        el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
      shownCache.set(el, v);
    }
    return v;
  };
  /** Present for a screen reader only: a sliver, or clipped to nothing. */
  const readerOnly = (el: Element | null): boolean => {
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const r = rect(e);
      const s = css(e);
      if (s.display === "contents") continue;
      if (
        (r.width <= 1 || r.height <= 1) &&
        (s.overflowX !== "visible" || s.position === "absolute")
      )
        return true;
      if (s.clipPath.startsWith("inset(50%")) return true;
    }
    return false;
  };

  // --- colours ---------------------------------------------------------------
  type Rgba = [number, number, number, number];
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const colours = new Map<string, Rgba>();
  /** Any CSS colour as sRGB, read back from a pixel (oklch, color-mix, …). */
  const rgba = (value: string): Rgba => {
    let c = colours.get(value);
    if (!c) {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = "transparent";
      ctx.fillStyle = value;
      ctx.fillRect(0, 0, 1, 1);
      const d = ctx.getImageData(0, 0, 1, 1).data;
      c = [d[0]!, d[1]!, d[2]!, d[3]! / 255];
      colours.set(value, c);
    }
    return c;
  };
  const over = (top: Rgba, under: Rgba): Rgba => {
    const a = top[3];
    return [
      top[0] * a + under[0] * (1 - a),
      top[1] * a + under[1] * (1 - a),
      top[2] * a + under[2] * (1 - a),
      1,
    ];
  };
  const luminance = ([r, g, b]: Rgba) => {
    const f = (v: number) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (a: Rgba, b: Rgba) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi! + 0.05) / (lo! + 0.05);
  };

  /** Whether the box draws an edge or a ground of its own. */
  const painted = (el: Element): boolean => {
    const s = css(el);
    if (s.display === "inline" || s.display === "contents") return false;
    if (rgba(s.backgroundColor)[3] > 0.02) return true;
    if (s.backgroundImage !== "none") return true;
    if (parseFloat(s.borderTopWidth) > 0 && rgba(s.borderTopColor)[3] > 0.02)
      return true;
    // A layer in a colour without alpha is no edge: the frame of a quiet surface that has none.
    const NO_ALPHA = /\/ 0\)|rgba\([^)]*, 0\)/;
    return s.boxShadow
      .split(/,(?![^(]*\))/)
      .some((layer) => /[1-9]/.test(layer) && !NO_ALPHA.test(layer));
  };

  // --- the parts of the story ------------------------------------------------
  const roots = [...document.body.children].filter(
    (el) =>
      !["SCRIPT", "STYLE", "LINK"].includes(el.tagName) &&
      !/^storybook-(docs|highlights|a11y)/.test(el.id) &&
      !(typeof el.className === "string" && el.className.startsWith("sb-")),
  );
  const all = roots
    .flatMap((r) => [r, ...r.querySelectorAll<HTMLElement>("*")])
    .filter(
      (el): el is HTMLElement =>
        (el instanceof HTMLElement || el instanceof SVGSVGElement) &&
        !el.matches(EXEMPT) &&
        shown(el),
    );
  const live = (el: Element) => !el.closest("[inert]");
  const disabled = (el: Element) =>
    !!el.closest(
      ":disabled, [aria-disabled=true], [data-disabled]:not([data-disabled=false])",
    );

  type Line = { node: Text; el: HTMLElement; text: string; rects: DOMRect[] };
  const lines: Line[] = [];
  for (const root of roots) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode() as Text | null; n; ) {
      const node = n;
      n = walk.nextNode() as Text | null;
      const el = node.parentElement;
      const text = node.data.trim();
      if (!el || !text || ["SCRIPT", "STYLE"].includes(el.tagName)) continue;
      // An element with `display: contents` has no box, its words are drawn.
      let host: Element | null = el;
      while (host && css(host).display === "contents")
        host = host.parentElement;
      if (!host || !shown(host) || css(el).visibility !== "visible") continue;
      if (el.matches(EXEMPT) || el.closest("svg")) continue;
      const range = document.createRange();
      range.setStart(node, node.data.indexOf(text[0]!));
      range.setEnd(node, node.data.trimEnd().length);
      const rects = [...range.getClientRects()].filter(
        (r) => r.width > 0.5 && r.height > 0.5,
      );
      if (rects.length && !readerOnly(el))
        lines.push({ node, el, text, rects });
    }
  }
  const linesIn = (el: Element) => lines.filter((l) => el.contains(l.node));

  const nameOf = (el: Element) =>
    (
      el.getAttribute("aria-label") ||
      (el instanceof HTMLInputElement && el.labels?.[0]?.textContent) ||
      el.textContent ||
      ""
    )
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 32);
  const partOf = (el: Element) => {
    const slots: string[] = [];
    for (
      let e: Element | null = el;
      e && slots.length < 2;
      e = e.parentElement
    ) {
      const slot = e.getAttribute("data-slot");
      if (slot) slots.unshift(slot);
    }
    const role = el.getAttribute("role");
    return `${slots.length ? `${slots.join(" > ")} · ` : ""}${el.tagName.toLowerCase()}${role ? `[role=${role}]` : ""}`;
  };
  const describe = (el: Element) => {
    const name = nameOf(el);
    return partOf(el) + (name ? ` "${name}"` : "");
  };
  const report = (
    rule: GeometryRule,
    el: Element,
    detail: string,
    size?: number,
  ) => {
    const key = `${rule}|${describe(el)}`;
    const before = seen.get(key);
    // Two parts of one name: the worse one speaks for both.
    if (before && (before.size ?? 0) >= (size ?? 0)) return;
    let host = el;
    while (css(host).display === "contents" && host.parentElement)
      host = host.parentElement;
    const r = rect(host);
    const finding: GeometryFinding = {
      rule,
      part: partOf(el),
      name: nameOf(el),
      detail,
      ...(size === undefined ? {} : { size: round(size) }),
      box: {
        x: round(r.x + window.scrollX),
        y: round(r.y + window.scrollY),
        width: round(r.width),
        height: round(r.height),
      },
    };
    seen.set(key, finding);
  };
  // A browser without a window can stop drawing: then a frame never comes, and
  // the layout read below is right without one.
  const frames = () =>
    new Promise<void>((resolve) => {
      setTimeout(resolve, 500);
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });
  const centre = (r: {
    x: number;
    y: number;
    width: number;
    height: number;
  }) => ({
    x: r.x + r.width / 2,
    y: r.y + r.height / 2,
  });

  // --- glyphs and short texts in their tiles ---------------------------------
  const glyphs = all.filter((el) => {
    if (!(el instanceof SVGSVGElement || el instanceof HTMLImageElement))
      return false;
    if (el.parentElement?.closest("svg")) return false;
    const r = rect(el);
    return r.width >= 6 && r.width <= 64 && r.height >= 6 && r.height <= 64;
  });
  const isTile = (el: Element) => {
    const r = rect(el);
    return (
      r.width <= 96 &&
      r.height <= 96 &&
      Math.max(r.width, r.height) / Math.min(r.width, r.height) <= 1.6
    );
  };
  /** The nearest box around `el` that draws itself or is pressed. */
  const boxAround = (el: Element): Element | null => {
    for (
      let p = el.parentElement;
      p && p !== document.body;
      p = p.parentElement
    )
      if (painted(p) || p.matches(CONTROL)) return p;
    return null;
  };
  if (wants("glyph-centre") || wants("glyph-line")) {
    for (const glyph of glyphs) {
      if (css(glyph).position === "absolute" && !live(glyph)) continue;
      const tile = boxAround(glyph);
      if (!tile || glyph.closest("[data-sonner-toaster] [data-removed=true]"))
        continue;
      const g = rect(glyph);
      const t = rect(tile);
      const texts = linesIn(tile);
      const others = glyphs.filter((o) => o !== glyph && tile.contains(o));
      const gc = centre(g);
      if (texts.length === 0) {
        // Glyphs swapped in one place share a centre; a row of them is no tile.
        const alone = others.every((o) => {
          const c = centre(rect(o));
          return Math.abs(c.x - gc.x) < 1 && Math.abs(c.y - gc.y) < 1;
        });
        if (!alone || !isTile(tile) || t.width < g.width || t.height < g.height)
          continue;
        const tc = centre(t);
        const dx = gc.x - tc.x;
        const dy = gc.y - tc.y;
        if (wants("glyph-centre") && Math.max(Math.abs(dx), Math.abs(dy)) > 0.5)
          report(
            "glyph-centre",
            tile,
            `${round(dx)} px across, ${round(dy)} px down from the centre of ${round(t.width)}×${round(t.height)}`,
            Math.max(Math.abs(dx), Math.abs(dy)),
          );
        continue;
      }
      // Beside one line of text the glyph stands on that line's middle.
      if (!wants("glyph-line") || t.height > 64) continue;
      const lineRects = texts.flatMap((l) => l.rects);
      const top = Math.min(...lineRects.map((r) => r.top));
      const bottom = Math.max(...lineRects.map((r) => r.bottom));
      const tallest = Math.max(...lineRects.map((r) => r.height));
      if (bottom - top > tallest * 1.35) continue;
      // A counter pinned to the glyph's corner is no text beside it.
      const pinned = texts.some((l) => {
        for (let e: Element | null = l.el; e && e !== tile; e = e.parentElement)
          if (css(e).position === "absolute") return true;
        return false;
      });
      if (pinned) continue;
      const near = lineRects
        .map((r) => ({
          r,
          gap: Math.max(r.left - g.right, g.left - r.right),
        }))
        .filter((x) => x.gap > -1)
        .sort((a, b) => a.gap - b.gap)[0];
      if (!near || near.gap > 24) continue;
      const dy = gc.y - centre(near.r).y;
      if (Math.abs(dy) > 1)
        report(
          "glyph-line",
          glyph.parentElement!,
          `${round(Math.abs(dy))} px ${dy > 0 ? "below" : "above"} the middle of its text`,
          Math.abs(dy),
        );
    }
  }
  if (wants("text-centre")) {
    for (const line of lines) {
      if (line.rects.length !== 1 || line.text.length > 4) continue;
      const tile = painted(line.el) ? line.el : boxAround(line.el);
      if (!tile || !isTile(tile) || rect(tile).height > 64) continue;
      if (linesIn(tile).length !== 1) continue;
      // A cell's text follows its column, not the middle of the cell.
      if (tile.matches("td, th")) continue;
      if (glyphs.some((g) => tile.contains(g))) continue;
      const c = centre(line.rects[0]!);
      const tc = centre(rect(tile));
      const spacing = parseFloat(css(line.el).letterSpacing) || 0;
      const dx = c.x - spacing / 2 - tc.x;
      const dy = c.y - tc.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) > 1)
        report(
          "text-centre",
          tile,
          `${round(dx)} px across, ${round(dy)} px down from the centre`,
          Math.max(Math.abs(dx), Math.abs(dy)),
        );
    }
  }

  // --- overflow and cut text -------------------------------------------------
  const clipping = (v: string) => v === "hidden" || v === "clip";
  const scrolling = (v: string) => v === "auto" || v === "scroll";
  if (wants("page-overflow")) {
    const doc = document.documentElement;
    if (doc.scrollWidth > doc.clientWidth + 1) {
      const held = (el: Element) => {
        for (let p = el.parentElement; p && p !== doc; p = p.parentElement)
          if (css(p).overflowX !== "visible") return true;
        return false;
      };
      const past = all
        .filter((el) => rect(el).right > vw + 1 && !held(el))
        .sort((a, b) => rect(b).right - rect(a).right);
      const cause =
        past.find((el) => !past.some((o) => o !== el && el.contains(o))) ??
        document.body;
      report(
        "page-overflow",
        cause,
        `the page is ${doc.scrollWidth} px wide in a window of ${doc.clientWidth}`,
        doc.scrollWidth - doc.clientWidth,
      );
    }
  }
  if (wants("spill")) {
    const parts: Array<{ el: Element; r: DOMRect }> = [
      ...lines.flatMap((l) => l.rects.map((r) => ({ el: l.el as Element, r }))),
      ...all
        .filter((el) => el.matches(CONTROL) && painted(el))
        .map((el) => ({ el: el as Element, r: rect(el) })),
    ];
    for (const { el, r } of parts) {
      if (readerOnly(el)) continue;
      // Text in a box that clips it (an ellipsis) never leaves that box.
      if (!el.matches(CONTROL) && css(el).overflowX !== "visible") continue;
      // Text may stand directly in the box that draws itself; a control in
      // the box around it.
      const own = !el.matches(CONTROL);
      for (let e: Element = el; e.parentElement; e = e.parentElement) {
        const p = own && e === el && painted(el) ? el : e.parentElement;
        if (p !== el) {
          const pos = css(e).position;
          if (/absolute|fixed|sticky/.test(pos)) break;
        }
        const s = css(p);
        if (s.overflowX !== "visible") break;
        if (p === document.body || !painted(p)) continue;
        const b = rect(p);
        const past = Math.max(r.right - b.right, b.left - r.left);
        const below = Math.max(r.bottom - b.bottom, b.top - r.top);
        // A line box may be taller than the control it is centred in.
        const slack = own ? 3 : 1;
        if (past > 1 || below > slack)
          report(
            "spill",
            el,
            `${round(Math.max(past, below))} px out of ${p === el ? "its own box" : describe(p)}`,
            Math.max(past, below),
          );
        break;
      }
    }
  }
  if (wants("letter-column")) {
    for (const { el, text, rects } of lines) {
      const rows = new Set(rects.map((r) => Math.round(r.top))).size;
      if (rows >= 4 && text.length / rows <= 2)
        report(
          "letter-column",
          el,
          `${text.length} letters on ${rows} lines`,
          rows,
        );
    }
  }
  // 1.234,56 · 12.500 · 1'234'567.89: digits in groups or with two decimals,
  // and any number beside its currency. Two digits, a point and two digits
  // alone are as likely a day or a time, so they need their currency.
  const amount = (text: string) =>
    /(?<![\d.,'’])(\d{1,3}(?:[.,'’\u00a0\u202f]\d{3})+(?:[.,]\d{1,3})?|\d+,\d{2}|\d{3,}\.\d{2})(?!\d|[.,'’]\d|\.)/.test(
      text,
    ) ||
    /(?:[€$£¥]|\b(?:EUR|CHF|USD|GBP))\s?[-+−]?\d|\d\s?(?:[€$£¥]|(?:EUR|CHF|USD|GBP)\b)/.test(
      text,
    );
  if (wants("figure-cut")) {
    // The value of a field is no text node: what a field cuts is read here.
    const typing = document.activeElement;
    for (const el of all) {
      if (!(el instanceof HTMLInputElement) || el === typing) continue;
      const number =
        css(el).textOverflow === "ellipsis" &&
        /^[^\p{L}]*\d[^\p{L}]*$/u.test(el.value);
      if (!number && !(amount(el.value) && el.value.length < 24)) continue;
      const over = el.scrollWidth - el.clientWidth;
      if (over > 1)
        report(
          "figure-cut",
          el,
          `${round(over)} px of "${el.value}" are cut`,
          over,
        );
    }
  }
  if (wants("text-clip") || wants("figure-cut")) {
    for (const { el, text, rects } of lines) {
      let ends = false;
      for (let p: Element | null = el; p && p !== document.body; ) {
        const s = css(p);
        const b = rect(p);
        if (scrolling(s.overflowX) || scrolling(s.overflowY)) break;
        const clamp = s.getPropertyValue("-webkit-line-clamp");
        if (s.textOverflow === "ellipsis" || (clamp && clamp !== "none"))
          ends = true;
        const cutsX = clipping(s.overflowX);
        const cutsY = clipping(s.overflowY);
        if ((cutsX || cutsY) && b.width > 1 && b.height > 1) {
          const right = Math.max(...rects.map((r) => r.right));
          const left = Math.min(...rects.map((r) => r.left));
          const bottom = Math.max(...rects.map((r) => r.bottom));
          const top = Math.min(...rects.map((r) => r.top));
          const slack = parseFloat(css(el).fontSize) * 0.3;
          const x = cutsX ? Math.max(right - b.right, b.left - left) : 0;
          const y = cutsY
            ? Math.max(bottom - b.bottom, b.top - top) - slack
            : 0;
          // A line wholly outside is moved away on purpose (a rolled label).
          const inside =
            right > b.left &&
            left < b.right &&
            bottom > b.top &&
            top < b.bottom;
          if (inside && (x > 1 || y > 1)) {
            const figure = amount(text) && text.length < 24;
            if (figure && x > 1 && wants("figure-cut"))
              report(
                "figure-cut",
                el,
                `${round(x)} px of the amount are cut`,
                x,
              );
            else if (
              !ends &&
              !el.closest("[title], [aria-hidden=true]") &&
              wants("text-clip")
            )
              report(
                "text-clip",
                el,
                `${round(Math.max(x, y))} px are cut`,
                Math.max(x, y),
              );
            break;
          }
        }
        p = p.parentElement;
      }
    }
  }

  // --- pressing things -------------------------------------------------------
  const controls = all.filter(
    (el) =>
      el.matches(CONTROL) &&
      live(el) &&
      !disabled(el) &&
      !el.closest("[aria-hidden=true]") &&
      css(el).pointerEvents !== "none" &&
      !(el instanceof HTMLInputElement && readerOnly(el) && !el.labels?.length),
  );
  if (wants("empty-control")) {
    const drawn = (el: Element) =>
      ["::before", "::after"].some((part) => {
        const s = getComputedStyle(el, part);
        return (
          !["none", "normal", '""'].includes(s.content) ||
          (s.content === '""' &&
            (s.backgroundImage !== "none" ||
              s.maskImage !== "none" ||
              rgba(s.backgroundColor)[3] > 0.02))
        );
      });
    for (const el of controls) {
      if (!el.matches("button, a[href], [role=radio], [role=tab]")) continue;
      if (el.matches("input")) continue;
      const r = rect(el);
      if (r.width < 20 || r.height < 20 || readerOnly(el)) continue;
      // A link or button laid over a whole row or a scrim draws nothing itself;
      // one of an icon button's size has nothing else to show it.
      if (
        !painted(el) &&
        !el.matches("[role=radio], [role=tab]") &&
        (r.width > 64 || r.height > 64)
      )
        continue;
      if (lines.some((l) => el.contains(l.el))) continue;
      const parts = [el, ...el.querySelectorAll("*")];
      if (
        parts.some(
          (e) =>
            shown(e) &&
            (e.matches("svg, img, canvas, video, picture") ||
              css(e).backgroundImage !== "none" ||
              css(e).maskImage !== "none" ||
              (e !== el && painted(e)) ||
              drawn(e)),
        )
      )
        continue;
      report("empty-control", el, `${round(r.width)}×${round(r.height)} px`);
    }
  }
  /** What a finger aims at: a hidden input's label, a bare field's frame. */
  const aimed = (el: HTMLElement): HTMLElement => {
    const r = rect(el);
    if (el instanceof HTMLInputElement) {
      const label = el.labels?.[0];
      // A box with its words around it: the finger may land on the words.
      if (label?.contains(el) && el.matches("[type=checkbox], [type=radio]"))
        return label;
      if (label && (r.width < 4 || r.height < 4 || css(el).opacity === "0"))
        return label;
    }
    if (el.matches("input, textarea, select")) {
      const frame = el.closest<HTMLElement>(FRAME);
      if (frame) return frame;
    }
    return el;
  };
  const modal = [
    ...document.querySelectorAll<HTMLElement>(
      '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]',
    ),
  ].filter((el) => shown(el) && /fixed|absolute/.test(css(el).position));
  const LAYER =
    '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [role="tooltip"], [data-sonner-toaster], [data-slot$="-overlay"], [data-slot$="-content"], [popover]';
  // Bringing a control into view moves every scroller around it; the next
  // theme and width start where the story stood.
  const home = [document.documentElement, ...all]
    .filter(
      (el) =>
        el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth,
    )
    .map((el) => ({ el, left: el.scrollLeft, top: el.scrollTop }));
  const goHome = () => {
    for (const { el, left, top } of home)
      if (el.scrollLeft !== left || el.scrollTop !== top)
        el.scrollTo({ left, top, behavior: "instant" });
  };
  if ((touch && wants("touch-target")) || wants("covered")) {
    for (const el of controls) {
      const target = aimed(el);
      let r = rect(target);
      if (r.width <= 1 || r.height <= 1) continue;
      // Behind an open layer nothing is meant to be pressed.
      if (modal.length && !modal.some((m) => m.contains(el))) continue;
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      // In a strip that scrolls sideways a control counts once it is brought
      // to the middle, clear of the chevrons at the strip's ends.
      let strip = target.parentElement;
      while (strip && !scrolling(css(strip).overflowX))
        strip = strip.parentElement;
      const inStrip = !!strip && strip.scrollWidth > strip.clientWidth + 1;
      if (inStrip || cx < 24 || cy < 24 || cx > vw - 24 || cy > vh - 24)
        target.scrollIntoView({
          block: "center",
          inline: "center",
          behavior: "instant",
        });
      const moved = rect(target);
      if (moved.top !== r.top || moved.left !== r.left) await frames();
      r = rect(target);
      let c = centre(r);
      const mine = (hit: Element | null) =>
        !!hit &&
        (target.contains(hit) ||
          el.contains(hit) ||
          (hit instanceof HTMLLabelElement && hit.control === el) ||
          (hit.closest("label") as HTMLLabelElement | null)?.control === el);
      // Its middle lies outside a box that clips it: not on screen at all.
      let clipped = false;
      for (let p = target.parentElement; p && !clipped; p = p.parentElement) {
        if (p === document.body || css(p).overflowX === "visible") continue;
        const b = rect(p);
        clipped =
          c.x < b.left || c.x > b.right || c.y < b.top || c.y > b.bottom;
      }
      if (clipped) continue;
      let hit = document.elementFromPoint(c.x, c.y);
      // Under a pinned bar where it happens to stand: scrolled away from it,
      // a control is free. Covered is what no scrolling brings out.
      if (hit && !mine(hit) && !hit.contains(target)) {
        target.scrollIntoView({
          block: "center",
          inline: "nearest",
          behavior: "instant",
        });
        await frames();
        r = rect(target);
        c = centre(r);
        hit = document.elementFromPoint(c.x, c.y);
      }
      if (wants("covered") && hit && !mine(hit) && !hit.contains(target)) {
        // The middle of a control may hold a control of its own (a row link).
        const inner = hit.closest(CONTROL);
        const nested =
          !!inner &&
          (target.contains(inner) ||
            (css(inner).zIndex !== "auto" && r.height > 56));
        if (!nested && !hit.closest(LAYER))
          report("covered", el, `its middle belongs to ${describe(hit)}`);
      }
      if (!touch || !wants("touch-target")) continue;
      if (r.width >= 44 && r.height >= 44) continue;
      // WCAG 2.5.8 "Inline": a link in a sentence is as tall as its line.
      if (
        el.tagName === "A" &&
        css(el).display.startsWith("inline") &&
        !!el.parentElement &&
        (el.parentElement.textContent ?? "").trim().length >
          (el.textContent ?? "").trim().length + 12 &&
        !el.parentElement.matches("li, nav")
      )
        continue;
      // A 44 px hit area of its own: where two of them meet they share the
      // overlap, and neither control is a small target for that. A point that
      // anything else takes (a layer, a box that clips the area) is lost.
      const reaches = ["::before", "::after"].some((part) => {
        const p = getComputedStyle(el, part);
        return (
          p.content !== "none" &&
          p.position === "absolute" &&
          p.pointerEvents !== "none" &&
          parseFloat(p.width) >= 44 &&
          parseFloat(p.height) >= 44
        );
      });
      const shared = (hit: Element | null, x: number, y: number) => {
        const other = hit?.closest(CONTROL);
        if (!reaches || !other) return false;
        const b = rect(other);
        return x < b.left || x > b.right || y < b.top || y > b.bottom;
      };
      // Farther out, a point that lies on another control's box is that
      // control's press, whoever answers it. A surface behind both is not one.
      const others = [...document.querySelectorAll(CONTROL)]
        .filter((o) => o !== el && !o.contains(el) && !el.contains(o))
        .map(rect)
        .filter(
          (b) =>
            b.width > 1 &&
            b.height > 1 &&
            !(
              b.left <= r.left &&
              b.right >= r.right &&
              b.top <= r.top &&
              b.bottom >= r.bottom
            ),
        );
      const taken = (x: number, y: number) =>
        others.some(
          (b) => x > b.left && x < b.right && y > b.top && y < b.bottom,
        );
      const h = 21;
      const takes = (dx: number, dy: number) => {
        const [x, y] = [c.x + dx, c.y + dy];
        const at = document.elementFromPoint(x, y);
        // What a neighbour's area shares counts beside the middle only.
        return Math.hypot(dx, dy) <= h
          ? mine(at) || shared(at, x, y)
          : mine(at) && !taken(x, y);
      };
      const reach = (dx: number, dy: number) => {
        let n = 0;
        while (n < 2 * h && takes(dx * (n + 1), dy * (n + 1))) n++;
        return n;
      };
      // An area may lie to one side, clear of the control beside it: where the
      // middle is not its middle, its whole length on that line counts.
      const small = (dx: number, dy: number) =>
        !(takes(-h * dx, -h * dy) && takes(h * dx, h * dy)) &&
        reach(-dx, -dy) + reach(dx, dy) < 2 * h;
      if ((r.width < 44 && small(1, 0)) || (r.height < 44 && small(0, 1)))
        report(
          "touch-target",
          el,
          `${round(r.width)}×${round(r.height)} px and no hit area beyond it`,
          44 - Math.min(r.width, r.height),
        );
    }
    goHome();
    await frames();
  }

  // --- pinned bars -----------------------------------------------------------
  if (wants("pinned-ground") || wants("pinned-gap")) {
    const bars = all.filter((el) => {
      const s = css(el);
      if (s.position !== "sticky" && s.position !== "fixed") return false;
      if (el.closest(LAYER)) return false;
      const r = rect(el);
      return (
        r.height >= 24 &&
        r.height <= vh * 0.4 &&
        r.width >= Math.min(vw, 600) / 2
      );
    });
    // A bar that lets presses through is drawn all the same; without this,
    // elementsFromPoint leaves it out.
    const solid = document.createElement("style");
    solid.textContent = "*{pointer-events:auto !important}";
    if (bars.length) document.head.appendChild(solid);
    for (const bar of bars) {
      let scroller: Element = document.documentElement;
      for (let p = bar.parentElement; p; p = p.parentElement)
        if (
          scrolling(css(p).overflowY) &&
          p.scrollHeight > p.clientHeight + 1
        ) {
          scroller = p;
          break;
        }
      const room = scroller.scrollHeight - scroller.clientHeight;
      if (room < 24) continue;
      const before = scroller.scrollTop;
      for (const at of [0.35, 0.6]) {
        scroller.scrollTo({ top: room * at, behavior: "instant" });
        await frames();
        const b = rect(bar);
        // A sticky bar that still travels with the page is at rest: what
        // stands above it there is its neighbour, not a row that goes by.
        const here = scroller.scrollTop;
        scroller.scrollTo({ top: here + 4, behavior: "instant" });
        const travels = Math.abs(rect(bar).top - b.top) > 1;
        scroller.scrollTo({ top: here, behavior: "instant" });
        if (travels) continue;
        // The strip between the scroller's upper edge and a bar pinned near it:
        // rows go by in there, cut off from the list they belong to.
        const edge =
          scroller === document.documentElement ? 0 : rect(scroller).top;
        const strip = b.top - edge;
        for (const { node, el } of lines) {
          if (bar.contains(el) || !scroller.contains(el)) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          if (strip > 2 && strip <= 32) {
            const above = [...range.getClientRects()].find(
              (r) =>
                Math.min(r.bottom, b.top) - Math.max(r.top, edge) > 2 &&
                Math.min(r.right, b.right) - Math.max(r.left, b.left) > 4,
            );
            if (above) {
              const x =
                (Math.max(above.left, b.left) +
                  Math.min(above.right, b.right)) /
                2;
              const y =
                (Math.max(above.top, edge) + Math.min(above.bottom, b.top)) / 2;
              if (document.elementFromPoint(x, y) === el) {
                report(
                  "pinned-gap",
                  bar,
                  `"${node.data.trim().slice(0, 24)}" shows in the ${round(strip)} px above it`,
                  strip,
                );
              }
            }
          }
          const under = [...range.getClientRects()].find(
            (r) =>
              Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > 4 &&
              Math.min(r.right, b.right) - Math.max(r.left, b.left) > 4,
          );
          if (!under) continue;
          const x =
            (Math.max(under.left, b.left) + Math.min(under.right, b.right)) / 2;
          const y =
            (Math.max(under.top, b.top) + Math.min(under.bottom, b.bottom)) / 2;
          const stack = document.elementsFromPoint(x, y);
          const mineAt = stack.indexOf(el);
          const barAt = stack.findIndex((e) => bar.contains(e));
          if (mineAt < 0 || barAt < 0 || barAt > mineAt) continue;
          let through = 1;
          for (const layer of stack.slice(0, mineAt)) {
            if (layer.contains(el)) continue;
            through *= 1 - rgba(getComputedStyle(layer).backgroundColor)[3];
            for (const pseudo of ["::before", "::after"]) {
              const s = getComputedStyle(layer, pseudo);
              if (
                s.content !== "none" &&
                (s.backgroundImage !== "none" ||
                  rgba(s.backgroundColor)[3] > 0.9)
              )
                through = 0;
            }
            if (getComputedStyle(layer).backgroundImage !== "none") through = 0;
          }
          if (through > 0.05) {
            report(
              "pinned-ground",
              bar,
              `"${node.data.trim().slice(0, 24)}" shows through at ${Math.round(through * 100)} %`,
              through * 100,
            );
            break;
          }
        }
      }
      scroller.scrollTo({ top: before, behavior: "instant" });
    }
    solid.remove();
    await frames();
  }

  // --- rows and columns of controls ------------------------------------------
  const boxes = (() => {
    const found: Element[] = [];
    for (const el of all) {
      const frame = el.matches(FRAME);
      if (!frame && !el.matches("button, a[href], select, input, textarea"))
        continue;
      if (
        el.matches(
          "[type=checkbox], [type=radio], [role=switch], [role=tab], [role=radio], [role=checkbox], [role=option], [role^=menuitem]",
        )
      )
        continue;
      if (
        !live(el) ||
        el.closest("[aria-hidden=true], table, [role=grid], nav")
      )
        continue;
      const box = frame && !painted(el) ? [...el.children].find(painted) : el;
      if (!box || !painted(box) || rect(box).height < 20) continue;
      if (readerOnly(box)) continue;
      if (found.some((f) => f.contains(box))) continue;
      found.push(box);
    }
    return found.filter((f) => !found.some((o) => o !== f && f.contains(o)));
  })();
  const sameRow = (a: DOMRect, b: DOMRect) =>
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) >
    Math.min(a.height, b.height) / 2;
  if (wants("row-height") || wants("row-line")) {
    // A pinned footer stands beside whatever has scrolled there: no row,
    // unless the two are laid out as one.
    const pin = (el: Element | null): Element | null =>
      !el || /fixed|sticky/.test(css(el).position) ? el : pin(el.parentElement);
    /** The flex or grid box two parts are laid out in, or none. */
    const layout = (a: Element, b: Element) => {
      let common: Element | null = a.parentElement;
      while (common && !common.contains(b)) common = common.parentElement;
      return common && /flex|grid/.test(css(common).display) ? common : null;
    };
    const passesBy = (a: Element, b: Element) => {
      if (pin(a) === pin(b)) return false;
      const s = layout(a, b) && css(layout(a, b)!);
      return !(s && /flex/.test(s.display) && /^row/.test(s.flexDirection));
    };
    for (const a of boxes) {
      const ra = rect(a);
      const next = boxes
        .filter((b) => b !== a)
        .map((b) => ({ b, r: rect(b), gap: rect(b).left - ra.right }))
        .filter(
          (x) =>
            x.gap >= -1 && x.gap <= 24 && sameRow(ra, x.r) && !passesBy(a, x.b),
        )
        .sort((x, y) => x.gap - y.gap)[0];
      if (!next) continue;
      // Neighbours inside one flex or grid row, not two columns of a page.
      if (!layout(a, next.b)) continue;
      // A field of several lines is taller than one of one line.
      const several = (el: Element) =>
        el.matches("textarea") || !!el.querySelector("textarea");
      if (several(a) || several(next.b)) continue;
      const dh = next.r.height - ra.height;
      const dy = centre(next.r).y - centre(ra).y;
      if (Math.abs(dh) > 0.5) {
        if (wants("row-height"))
          report(
            "row-height",
            a,
            `${round(ra.height)} px beside ${round(next.r.height)} px of ${describe(next.b)}`,
            Math.abs(dh),
          );
      } else if (Math.abs(dy) > 0.5 && wants("row-line"))
        report(
          "row-line",
          a,
          `${round(Math.abs(dy))} px off ${describe(next.b)}`,
          Math.abs(dy),
        );
    }
  }
  if (wants("row-fill")) {
    const FORM = 'form, [data-slot="field-group"], [data-slot="fieldset"]';
    for (const form of all.filter((el) => el.matches(FORM))) {
      const own = boxes.filter(
        (b) =>
          form.contains(b) &&
          (b.closest(FRAME) || (b.matches("button[type=submit]") && vw < 640)),
      );
      if (own.length < 2) continue;
      const rects = own.map((b) => ({ b, r: rect(b) }));
      for (const { b, r } of rects) {
        const others = [
          ...rects.filter((x) => x.b !== b).map((x) => x.r),
          // A field whose frame is not one of the known ones still fills the row.
          ...controls
            .filter((c) => form.contains(c) && !b.contains(c))
            .map((c) => rect(c)),
          ...lines
            .filter(
              (l) =>
                form.contains(l.el) &&
                !b.contains(l.el) &&
                !l.el.closest("label"),
            )
            .flatMap((l) => l.rects),
        ];
        if (others.some((o) => sameRow(r, o))) continue;
        // Its column is the widest part it lies under, wherever it is aligned.
        const column = Math.max(
          ...rects
            .filter((x) => x.r.left <= r.left + 1 && x.r.right >= r.right - 1)
            .map((x) => x.r.width),
        );
        if (r.width < column - 2)
          report(
            "row-fill",
            b,
            `${round(r.width)} px in a column of ${round(column)} px`,
            column - r.width,
          );
      }
    }
  }

  // --- contrast --------------------------------------------------------------
  if (wants("contrast")) {
    /** The ground under an element, or null where a picture or a layer decides. */
    const ground = (el: Element): Rgba | null => {
      const stack: Rgba[] = [];
      for (let e: Element | null = el; e; e = e.parentElement) {
        const s = css(e);
        if (s.backgroundImage !== "none" || Number(s.opacity) < 1) return null;
        // A disc drawn by a pseudo-element is a layer of its own.
        for (const layer of ["::before", "::after"]) {
          const drawn = getComputedStyle(e, layer);
          if (
            drawn.content !== "none" &&
            (rgba(drawn.backgroundColor)[3] > 0 ||
              drawn.backgroundImage !== "none")
          )
            return null;
        }
        const c = rgba(s.backgroundColor);
        if (c[3] > 0) stack.push(c);
        if (c[3] >= 0.995) break;
        if (/absolute|fixed/.test(s.position)) return null;
      }
      return stack.reduceRight<Rgba>((under, c) => over(c, under), [
        ...(document.documentElement.classList.contains("dark")
          ? [0, 0, 0]
          : [255, 255, 255]),
        1,
      ] as Rgba);
    };
    for (const { el } of lines) {
      if (!el.isConnected || disabled(el)) continue;
      if (el.closest("[aria-hidden=true]")) continue;
      const under = ground(el);
      if (!under) continue;
      const s = css(el);
      if (s.backgroundClip === "text") continue;
      const size = parseFloat(s.fontSize);
      const large =
        size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700);
      const min = large ? 3 : 4.5;
      const got = ratio(over(rgba(s.color), under), under);
      if (got < min - 0.01)
        report(
          "contrast",
          el,
          `${got.toFixed(2)}:1, wanted ${min}:1`,
          min - got,
        );
    }
    for (const glyph of glyphs) {
      const control = glyph.closest(CONTROL);
      if (!control || disabled(control) || linesIn(control).length) continue;
      if (glyph instanceof HTMLImageElement) continue;
      const under = ground(glyph);
      const shape = glyph.querySelector("path, circle, line, rect, polyline");
      if (!shape) continue;
      const drawn = getComputedStyle(shape);
      const ink = rgba(drawn.stroke !== "none" ? drawn.stroke : drawn.fill);
      if (!under) continue;
      const got = ratio(over(ink, under), under);
      if (got < 2.99)
        report(
          "contrast",
          control,
          `its glyph ${got.toFixed(2)}:1, wanted 3:1`,
          3 - got,
        );
    }
  }

  // --- typeface --------------------------------------------------------------
  if (wants("typeface")) {
    // A library's own sheet sets a face on its root, or a native control keeps
    // the system's: a field's words are no text node, so it is asked itself.
    // Code is monospaced on purpose.
    const face = (el: Element) =>
      css(el)
        .fontFamily.split(",")[0]!
        .trim()
        .replace(/^["']|["']$/g, "");
    const own = face(document.body);
    const typed = all.filter((el) =>
      el.matches(
        "textarea, select, input:not([type=checkbox], [type=radio], [type=range], [type=color], [type=file], [type=hidden])",
      ),
    );
    for (const el of [...lines.map((l) => l.el), ...typed]) {
      // A message that came and went while the rules above were looking.
      if (!el.isConnected) continue;
      const got = face(el);
      if (got !== own && !/mono|menlo|courier/i.test(got))
        report("typeface", el, `${got}, the page is set in ${own}`);
    }
  }

  return [...seen.values()];
};
