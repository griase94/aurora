/**
 * The Button's contract: canonical sizes and variants, the deprecated
 * names that still resolve to them, the size and variant markers, the gated
 * state and the disabled surface.
 *
 * The `data-variant` and `data-button-size` markers are written AFTER the
 * rest-props spread, so nothing a caller passes can replace them. `data-slot`
 * stays the caller's to rename (Dialog.Close's child props carry
 * `data-slot="dialog-close"`, routes hook e2e onto `data-slot="new-cta"`), so
 * every kit selector keys on `[data-button-size]`: keyed on
 * `[data-slot=button]`, the docked Abbrechen, the footer's full width and the
 * gated surface silently missed the Abbrechen of six app dialogs.
 */
import { render, cleanup, fireEvent } from "@testing-library/svelte";
import { describe, it, expect, afterEach, vi } from "vitest";
import { createRawSnippet } from "svelte";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DOCKED_CANCEL } from "../dialog/dialog-footer.svelte";
import * as announcer from "../../../a11y/announce.js";
import {
  AURORA_CONTEXT_KEY,
  createAuroraContext,
} from "../_shared/aurora-context.js";
import { formMessagesDe } from "../../../locales/de/chrome.js";
import Button, {
  BUTTON_FIT_CONTAINER,
  buttonVariants,
  BUTTON_SIZE_ALIASES,
  BUTTON_SIZES,
  BUTTON_VARIANT_ALIASES,
  BUTTON_VARIANTS,
  resolveButtonVariant,
} from "./button.svelte";
import IconButton from "../icon-button/IconButton.svelte";
import Download from "@lucide/svelte/icons/download";

afterEach(() => cleanup());

const label = createRawSnippet(() => ({ render: () => "<span>Speichern</span>" }));

function root(container: HTMLElement): HTMLElement {
  const el = container.querySelector<HTMLElement>("button, a");
  if (!el) throw new Error("Button rendered no root element");
  return el;
}

describe("Button data-button-size", () => {
  it("marks a cta button", () => {
    const { container } = render(Button, { props: { size: "cta" } });
    expect(root(container).getAttribute("data-button-size")).toBe("md");
  });

  it("a Button without a size is md, the 44/40 row geometry", () => {
    const { container } = render(Button, { props: {} });
    expect(root(container).getAttribute("data-button-size")).toBe("md");
    expect(root(container).getAttribute("data-variant")).toBe("primary");
  });

  it("marks the <a> branch too, with the canonical name of an alias", () => {
    const { container } = render(Button, {
      props: { href: "/app", size: "row" },
    });
    const el = root(container);
    expect(el.tagName).toBe("A");
    expect(el.getAttribute("data-button-size")).toBe("md");
  });

  it("cannot be overwritten by a caller, while data-slot still can", () => {
    const { container } = render(Button, {
      props: {
        size: "cta",
        "data-slot": "dialog-close",
        "data-button-size": "x",
      } as Record<string, unknown>,
    });
    const el = root(container);
    expect(el.getAttribute("data-slot")).toBe("dialog-close");
    expect(el.getAttribute("data-button-size")).toBe("md");
  });

  it("no kit stylesheet or class keys on data-slot=button, which a caller may rename", () => {
    const css = readFileSync(join(__dirname, "button.css"), "utf8");
    expect(css).not.toMatch(/\[data-slot="button"\]/);
    for (const c of [BUTTON_FIT_CONTAINER, DOCKED_CANCEL]) expect(c).not.toContain("data-slot=button");
  });
});

describe("Button deprecated names (kept until a cleanup release)", () => {
  it.each(Object.entries(BUTTON_VARIANT_ALIASES).filter(([a]) => a !== "fill"))(
    "variant %s renders exactly %s",
    (alias, [variant, tone]) => {
      expect(buttonVariants({ variant: alias as never })).toBe(
        buttonVariants({ variant, tone }),
      );
    },
  );
  it.each(Object.entries(BUTTON_SIZE_ALIASES).filter(([a]) => a !== "cta"))("size %s renders exactly %s", (alias, target) => {
    expect(buttonVariants({ size: alias as never })).toBe(buttonVariants({ size: target }));
  });
  it("cta keeps its old look: 44px at every width, 20px padding", () => {
    const cls = buttonVariants({ size: "cta" as never }).split(" ");
    expect(cls).toEqual(expect.arrayContaining(["min-h-11", "px-5"]));
    expect(cls).not.toContain("px-4");
  });
  it("the old squares keep their 40px step on a fine pointer (the row token)", () => {
    for (const size of ["icon", "icon-toolbar", "icon-lg", "icon-cta"])
      expect(buttonVariants({ size: size as never })).toContain("[--au-control-h-md:var(--au-control-h-row)]");
  });
  it("fill renders as the codemod's output: a primary with its own --au-button-fill", () => {
    const alias = root(render(Button, { props: { variant: "fill" } as Record<string, unknown> }).container);
    const migrated = root(
      render(Button, { props: { variant: "primary", style: "--au-button-fill: var(--button-fill, var(--primary-strong))" } }).container,
    );
    // button.css paints both through one selector: the alias by its class, the migrated call by its style.
    const ownFill = '[data-look="primary"]:is([style*="--au-button-fill"], [class*="--au-button-fill:"], .btn-fill)';
    expect(alias.getAttribute("data-look")).toBe("primary");
    expect(alias.matches(ownFill)).toBe(true);
    expect(migrated.matches(ownFill)).toBe(true);
    expect(alias.className.replace(" btn-fill", "")).toBe(migrated.className);
  });
  it("an own fill set by a Tailwind arbitrary class counts as one, gated too", () => {
    const ownFill = '[data-look="primary"]:is([style*="--au-button-fill"], [class*="--au-button-fill:"], .btn-fill)';
    const cls = "[--au-button-fill:var(--x)]";
    const plain = root(render(Button, { props: { class: cls } }).container);
    expect(plain.matches(ownFill)).toBe(true);
    expect(plain.matches(`[data-button-size]:not([data-look="primary"]:not([style*="--au-button-fill"], [class*="--au-button-fill:"], .btn-fill))`)).toBe(true);
    const gated = root(render(Button, { props: { class: cls, gated: true } }).container);
    expect(gated.hasAttribute("data-gate")).toBe(true);
    expect(gated.matches(ownFill)).toBe(true);
    // A primary without one keeps the brand glow and the pink gate ground.
    expect(root(render(Button, { props: { gated: true } }).container).matches(ownFill)).toBe(false);
  });
  it("resolveButtonVariant (deprecated) returns the name a Button still accepts, tone kept", () => {
    expect(resolveButtonVariant("critical")).toBe("critical");
    expect(resolveButtonVariant("danger")).toBe("critical");
    expect(resolveButtonVariant("destructive")).toBe("critical-subtle");
    expect(resolveButtonVariant("safe")).toBe("success");
    expect(resolveButtonVariant("fill")).toBe("fill");
    expect(resolveButtonVariant("outline")).toBe("secondary");
    expect(resolveButtonVariant(undefined)).toBe("primary");
    const { container } = render(Button, { props: { variant: resolveButtonVariant("danger") } });
    expect(root(container).getAttribute("data-look")).toBe("critical");
  });
  it("an alias marks the element with its canonical names", () => {
    const { container } = render(Button, {
      props: { variant: "danger", size: "icon-toolbar" } as Record<string, unknown>,
    });
    expect(root(container).getAttribute("data-variant")).toBe("primary");
    expect(root(container).getAttribute("data-tone")).toBe("critical");
    expect(root(container).getAttribute("data-button-size")).toBe("icon");
  });
});

describe("Button variant × size classes", () => {
  it("every canonical pair renders the same class list (snapshot)", () => {
    const table: Record<string, string> = {};
    for (const variant of BUTTON_VARIANTS)
      for (const size of BUTTON_SIZES) table[`${variant}/${size}`] = buttonVariants({ variant, size });
    expect(table).toMatchSnapshot();
  });
  it("no variant or size dims with opacity or an alpha step", () => {
    for (const variant of BUTTON_VARIANTS)
      for (const size of BUTTON_SIZES) {
        const cls = buttonVariants({ variant, size });
        expect(cls, `${variant}/${size}`).not.toMatch(/(^|\s)[\w:[\]-]*opacity-\d/);
        expect(cls, `${variant}/${size}`).not.toMatch(/(^|\s)(bg|text|border)-[a-z-]+\/\d+/);
      }
  });
  it("every size keeps every variant's label colour (tailwind-merge drops none)", () => {
    for (const variant of BUTTON_VARIANTS) {
      const md = buttonVariants({ variant, size: "md" }).split(/\s+/);
      for (const size of BUTTON_SIZES) {
        const cls = buttonVariants({ variant, size }).split(/\s+/);
        for (const c of md.filter((x) => /^text-(?!sm$|base$|balance$|pretty$)/.test(x)))
          expect(cls, `${variant}/${size} lost ${c}`).toContain(c);
      }
    }
  });

  it("one press grammar: press-scale in the base, no per-variant active scale", () => {
    for (const variant of BUTTON_VARIANTS) {
      const cls = buttonVariants({ variant });
      expect(cls).toContain("press-scale");
      expect(cls).not.toMatch(/active:scale|active:translate/);
    }
  });
});

describe("Button core variants", () => {
  // Core ships no product identity; the booking acts are the app's
  // BookingButton on the generic `fill` variant.
  it("names no booking-* variant", () => {
    expect(BUTTON_VARIANTS.filter((v) => v.startsWith("booking"))).toEqual([]);
    // `fill` is deprecated: a primary with `--au-button-fill` set paints that fill.
    expect(buttonVariants({ variant: "fill" }).split(" ")).toContain("btn-fill");
    expect(readFileSync(join(__dirname, "button.css"), "utf8")).toMatch(
      /\.btn-fill \{\s*--au-button-fill: var\(--button-fill, var\(--primary-strong\)\);/,
    );
    expect(buttonVariants({ variant: "primary" })).toContain("linear-gradient(var(--au-button-fill,transparent)");
  });

  it("an ancestor's --au-button-fill never reaches a plain primary (registered, not inherited)", () => {
    expect(readFileSync(join(__dirname, "button.css"), "utf8")).toMatch(
      /@property --au-button-fill \{\s*syntax: "\*";\s*inherits: false;\s*\}/,
    );
  });

  // A core caller that writes `variant="fill"` and sets no
  // --button-fill must not get a white label on a transparent ground.
  it("falls back to the primary's AA pink when the caller lends no fill", () => {
    const { container } = render(Button, { props: { variant: "fill" } as Record<string, unknown> });
    // button.css: `.btn-fill { --au-button-fill: var(--button-fill, var(--primary-strong)) }`
    expect(root(container).classList).toContain("btn-fill");
  });
});

describe("Button disabled surface", () => {
  // A faded fill fails its own label (a 50 % green measured 2.07:1); every
  // filled variant locks to the neutral --c-off surface instead.
  it.each(["primary", "critical", "success", "fill"] as const)(
    "%s locks to --c-off with ink-500",
    (variant) => {
      const classes = buttonVariants({ variant }).split(/\s+/);
      for (const cls of [
        "disabled:not-aria-busy:bg-(--c-off)",
        "disabled:not-aria-busy:text-ink-500",
      ]) {
        expect(classes, `${variant} ${cls}`).toContain(cls);
      }
    },
  );

  // On the slab a secondary that is off wore the ground of one under a pointer.
  it.each(["secondary", "critical-subtle", "warn-subtle"] as const)(
    "%s gives its ground back and keeps a hairline, with ink-500",
    (variant) => {
      const off = buttonVariants({ variant })
        .split(/\s+/)
        .filter((c) => /^disabled:not-aria-busy:(bg|border|text)-/.test(c));
      expect(off.sort()).toEqual([
        "disabled:not-aria-busy:bg-(--au-button-secondary-ground-off)",
        "disabled:not-aria-busy:bg-none",
        "disabled:not-aria-busy:border-(--au-button-secondary-edge-off)",
        "disabled:not-aria-busy:text-ink-500",
      ]);
    },
  );
});

describe("Button depth", () => {
  const LOOKS = [
    ["secondary", { variant: "secondary" }],
    ["critical", { variant: "primary", tone: "critical" }],
    ["success", { variant: "primary", tone: "success" }],
  ] as const;
  const classesOf = (o: Parameters<typeof buttonVariants>[0]) => buttonVariants(o).split(/\s+/);
  const depthOf = (classes: string[]) => classes.filter((c) => /--au-button-[a-z]+-(elev|press|face)/.test(c)).sort();

  it("each look wears its own roles, and the primary, the tints, ghost and link none", () => {
    expect(depthOf(classesOf({ variant: "secondary" }))).toEqual([
      "[--button-depth:var(--au-button-secondary-elev)]",
      "[--button-face:var(--au-button-secondary-face)]",
      "active:[--button-depth:var(--au-button-secondary-press)]",
    ]);
    expect(classesOf({ variant: "secondary" })).toEqual(
      expect.arrayContaining(["bg-(--au-button-secondary-ground)", "bg-(image:--button-face)", "shadow-(--button-depth)"]),
    );
    for (const tone of ["critical", "success"] as const)
      expect(depthOf(classesOf({ variant: "primary", tone })), tone).toEqual([
        `[--button-depth:var(--au-button-${tone}-elev)]`,
        `active:[--button-depth:var(--au-button-${tone}-press)]`,
        `hover:[--button-depth:var(--au-button-${tone}-elev-hover)]`,
      ]);
    for (const o of [
      { variant: "primary" },
      { variant: "secondary", tone: "critical" },
      { variant: "secondary", tone: "warn" },
      { variant: "ghost" },
      { variant: "ghost", tone: "critical" },
      { variant: "link" },
      { variant: "link", tone: "critical" },
    ] as const)
      expect(depthOf(classesOf(o)), JSON.stringify(o)).toEqual([]);
  });

  it.each(LOOKS)("%s loses its shadow while focused and when disabled, and its face when disabled", (_, o) => {
    const classes = classesOf(o);
    expect(classes).toEqual(
      expect.arrayContaining([
        "shadow-(--button-depth)",
        "focus-visible:[--button-depth:0_0_#0000]",
        "disabled:not-aria-busy:shadow-none",
        "disabled:not-aria-busy:bg-none",
      ]),
    );
  });

  it.each(LOOKS)("%s: a caller's own shadow is the only one left, in every state but disabled", (_, o) => {
    const shadows = (classes: string[]) => classes.filter((c) => /(^|:)shadow-/.test(c)).sort();
    const own = "shadow-(--pill-edge-ring)";
    expect(shadows(classesOf({ ...o, class: own }))).toEqual(["disabled:not-aria-busy:shadow-none", own]);
    // The component's own merger knows Aurora's shadow roles too; a state of the caller's joins them.
    for (const cls of [own, "shadow-elev-2", "shadow-elev-2 hover:shadow-elev-3"]) {
      const el = root(render(Button, { props: { ...o, class: cls } }).container);
      expect(shadows([...el.classList]), cls).toEqual(["disabled:not-aria-busy:shadow-none", ...cls.split(" ")].sort());
      cleanup();
    }
  });

  it("a caller's gradient replaces the face of a secondary, and nothing but disabled takes it away", () => {
    const o = { variant: "secondary", class: "bg-linear-to-r from-white to-black" } as const;
    const rendered = root(render(Button, { props: o }).container);
    for (const classes of [classesOf(o), [...rendered.classList]]) {
      expect(classes).toContain("bg-linear-to-r");
      expect(classes).toContain("bg-(--au-button-secondary-ground)");
      expect(classes).not.toContain("bg-(image:--button-face)");
      expect(classes.filter((c) => c.endsWith("bg-none"))).toEqual(["disabled:not-aria-busy:bg-none"]);
    }
  });

  it("a caller's gradient written as [background-image:…] replaces the face of a secondary too", () => {
    const own = "[background-image:linear-gradient(red,blue)]";
    const rendered = root(render(Button, { props: { variant: "secondary", class: own } }).container);
    expect([...rendered.classList]).toContain(own);
    expect([...rendered.classList]).toContain("bg-(--au-button-secondary-ground)");
    expect([...rendered.classList]).not.toContain("bg-(image:--button-face)");
  });

  it.each(LOOKS)("%s as a disabled link has no depth and no face; a busy one keeps them", (look, o) => {
    const a = root(render(Button, { props: { ...o, href: "/app", disabled: true } }).container);
    expect(a.tagName).toBe("A");
    expect(a.getAttribute("aria-disabled")).toBe("true");
    expect(a.hasAttribute("aria-busy")).toBe(false);
    expect([...a.classList]).toContain("aria-disabled:not-aria-busy:[--button-depth:0_0_#0000]");
    if (look === "secondary") expect([...a.classList]).toContain("aria-disabled:not-aria-busy:[--button-face:none]");
    cleanup();
    const busy = root(render(Button, { props: { ...o, href: "/app", loading: true } }).container);
    expect(busy.getAttribute("aria-busy")).toBe("true");
  });

  it.each(LOOKS)("%s has no shadow and no face while gated: the state rule beats its utilities", (look, o) => {
    const el = root(render(Button, { props: { ...o, gated: true } }).container);
    expect(el.getAttribute("data-look")).toBe(look);
    const css = readFileSync(join(__dirname, "button.css"), "utf8");
    const gate = "[data-button-size]:is([data-gate], .btn-gated)";
    expect(el.matches(gate)).toBe(true);
    const at = css.indexOf(`${gate} {`);
    expect(css.lastIndexOf("@layer aurora-states {", at)).toBeGreaterThan(css.lastIndexOf("@layer aurora.components {", at));
    const body = css.slice(at, css.indexOf("}", at));
    expect(body).toMatch(/background-image: none;/);
    expect(body).toMatch(/box-shadow: none;/);
  });

  it("the face of a neutral button is off in forced colours", () => {
    expect(classesOf({ variant: "secondary" })).toContain("forced-colors:[--button-face:none]");
  });
});

describe("Button warn-subtle hover", () => {
  // Any step on the warn tint takes the Light label under 4.5:1 (a 6 % ink
  // step measured 3.99:1): the ground stays, the edge speaks.
  it("never changes its ground on hover; the edge becomes the warn mark", () => {
    const classes = buttonVariants({ variant: "warn-subtle" }).split(/\s+/);
    expect(classes.filter((c) => c.startsWith("hover:bg-"))).toEqual([]);
    expect(classes).toContain("hover:border-severity-warn-accent");
    expect(classes).toContain("hover:ring-severity-warn-accent");
  });
});

describe("Button gated", () => {
  it("stays focusable and announced, and refuses the default action", async () => {
    const onclick = vi.fn();
    const { container } = render(Button, {
      props: { gated: true, type: "submit", onclick, children: label },
    });
    const el = root(container) as HTMLButtonElement;
    expect(el.disabled).toBe(false);
    expect(el.getAttribute("aria-disabled")).toBe("true");
    expect(el.hasAttribute("data-gate")).toBe(true);
    const ev = new MouseEvent("click", { bubbles: true, cancelable: true });
    el.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    // The caller's handler still runs, so it can point at the reason.
    expect(onclick).toHaveBeenCalledTimes(1);
  });

  it("an ungated button submits as usual", async () => {
    const { container } = render(Button, { props: { type: "submit", children: label } });
    const el = root(container);
    expect(el.hasAttribute("aria-disabled")).toBe(false);
    const ev = new MouseEvent("click", { bubbles: true, cancelable: true });
    await fireEvent(el, ev);
    expect(ev.defaultPrevented).toBe(false);
  });
});

describe("Button busy", () => {
  it("is aria-busy and aria-disabled, never natively disabled, so focus stays on it", () => {
    const { container } = render(Button, { props: { loading: true, type: "submit", children: label } });
    const el = root(container) as HTMLButtonElement;
    expect(el.disabled).toBe(false);
    expect(el.getAttribute("aria-busy")).toBe("true");
    expect(el.getAttribute("aria-disabled")).toBe("true");
  });

  it("refuses a second press: no submit, no handler", () => {
    const onclick = vi.fn();
    const { container } = render(Button, { props: { loading: true, type: "submit", onclick, children: label } });
    const ev = new MouseEvent("click", { bubbles: true, cancelable: true });
    root(container).dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(onclick).not.toHaveBeenCalled();
  });

  it("a focused button that starts loading keeps the focus", async () => {
    const { container, rerender } = render(Button, { props: { loading: false, children: label } });
    const el = root(container);
    el.focus();
    expect(document.activeElement).toBe(el);
    await rerender({ loading: true, children: label });
    expect(document.activeElement).toBe(el);
  });

  it("renders no spacer and only a boxless spinner at rest, so `loading` costs no geometry", () => {
    const { container } = render(Button, { props: { loading: false, children: label } });
    expect(container.querySelector('[data-slot="button-spacer"]')).toBeNull();
    // The label wrapper is display: contents at rest; the CSS hides the spinner.
    expect(container.querySelector('[data-slot="button-label"]')!.className).toContain("contents");
    expect(container.querySelector('[data-slot="button-spinner"] svg')).toBeNull();
  });

  it("explicit `disabled` still disables natively", () => {
    const { container } = render(Button, { props: { disabled: true, children: label } });
    expect((root(container) as HTMLButtonElement).disabled).toBe(true);
  });

  it("busy wins over disabled: running, focusable, refusing", () => {
    const { container } = render(Button, { props: { disabled: true, loading: true, children: label } });
    const el = root(container) as HTMLButtonElement;
    expect(el.disabled).toBe(false);
    expect(el.getAttribute("aria-busy")).toBe("true");
    expect(el.getAttribute("aria-disabled")).toBe("true");
  });

  it("keeps the label in the tree beside the spinner (busy copy is read and seen)", () => {
    const busyLabel = createRawSnippet(() => ({ render: () => "<span>Wird gespeichert …</span>" }));
    const { container } = render(Button, { props: { loading: true, children: busyLabel } });
    const lab = container.querySelector('[data-slot="button-label"]')!;
    expect(lab.textContent).toContain("Wird gespeichert");
    expect(lab.getAttribute("aria-hidden")).toBeNull();
    expect(container.querySelector('[data-slot="button-spinner"] svg')).not.toBeNull();
    expect(container.querySelector('[data-slot="button-spinner-centre"]')).toBeNull();
  });
});

describe("Button done hold", () => {
  it("doneMs={Infinity} holds the done state until the caller resets it", () => {
    vi.useFakeTimers();
    try {
      const { container } = render(Button, {
        props: { done: true, doneMs: Number.POSITIVE_INFINITY, children: label },
      });
      vi.advanceTimersByTime(10_000);
      expect(root(container).hasAttribute("data-done")).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("Button as a link", () => {
  it("a gated link has no href (no modifier-click escape), stays focusable and announced", () => {
    const { container } = render(Button, { props: { href: "/app", gated: true, children: label } });
    const a = root(container) as HTMLAnchorElement;
    expect(a.tagName).toBe("A");
    expect(a.hasAttribute("href")).toBe(false);
    expect(a.getAttribute("tabindex")).toBe("0");
    expect(a.getAttribute("role")).toBe("link");
    expect(a.getAttribute("aria-disabled")).toBe("true");
  });

  it("Enter on a gated link runs the caller's handler (a link without href fires no click itself)", async () => {
    const onclick = vi.fn();
    const { container } = render(Button, { props: { href: "/app", gated: true, onclick, children: label } });
    const a = root(container);
    const ev = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
    a.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(onclick).toHaveBeenCalledTimes(1);
  });

  it("a link that is off refuses its click: the caller's handler does not run", async () => {
    const onclick = vi.fn();
    const { container } = render(Button, { props: { href: "/app", disabled: true, onclick, children: label } });
    await fireEvent.click(root(container));
    expect(onclick).not.toHaveBeenCalled();
  });

  it("a link that is off wears the off surface; a gated, a busy and a live one keep theirs", () => {
    const off = "a[data-button-size][data-disabled]:not([data-gate], .btn-gated)";
    const css = readFileSync(join(__dirname, "button.css"), "utf8").replace(/\s+/g, " ");
    expect(css).toContain(`${off} {`);
    // A secondary that is off, a toned one too, takes its own pair, and as the later rule.
    const own = css.indexOf('&[data-variant="secondary"]:not([data-charge]) { background-color: var(--au-button-secondary-ground-off); border-color: var(--au-button-secondary-edge-off); }');
    expect(own).toBeGreaterThan(css.indexOf("border-color: var(--c-off-edge)"));
    const matches = (props: Record<string, unknown>) => {
      const el = root(render(Button, { props: { href: "/app", children: label, ...props } }).container);
      const hit = el.matches(off);
      cleanup();
      return hit;
    };
    expect(matches({ disabled: true })).toBe(true);
    expect(matches({})).toBe(false);
    expect(matches({ gated: true })).toBe(false);
    expect(matches({ pending: true })).toBe(false);
    // Not Button's `disabled`: the old gate class, and an attribute of the caller's.
    expect(matches({ "aria-disabled": "true", class: "btn-gated" })).toBe(false);
    expect(matches({ "aria-disabled": "true" })).toBe(false);
  });

  it("only a done label with a very long word may break inside, so a usual one keeps the button's width", () => {
    const done = (doneLabel: string) => {
      const { container } = render(Button, { props: { done: false, doneLabel, children: label } });
      const cls = container.querySelector('[data-slot="button-done"]')!.className;
      cleanup();
      return cls;
    };
    expect(done("Alles gespeichert")).not.toContain("overflow-wrap");
    expect(done("Zuwendungsbescheinigung verschickt")).toContain("[overflow-wrap:anywhere]");
  });

  it("Enter on a live link is left to the browser", () => {
    const onclick = vi.fn();
    const { container } = render(Button, { props: { href: "/app", onclick, children: label } });
    const ev = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
    root(container).dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(false);
    expect(onclick).not.toHaveBeenCalled();
  });
});

describe("Button wrapping (WCAG 1.4.4)", () => {
  it("md and cta are minimum heights that wrap between words; sm and icons stay on one line", () => {
    for (const size of ["md", "cta"] as const) {
      const cls = buttonVariants({ size });
      expect(cls).toContain(size === "md" ? "min-h-control-md" : "min-h-11");
      expect(cls).toContain("h-auto");
      expect(cls).toContain("whitespace-normal");
      expect(cls).not.toContain("whitespace-nowrap");
    }
    for (const size of ["sm", "icon", "icon-sm"] as const) {
      expect(buttonVariants({ size })).toContain("whitespace-nowrap");
    }
  });
});

describe("Button pending announcement", () => {
  const spy = () => vi.spyOn(announcer, "announce").mockImplementation(() => {});
  afterEach(() => vi.restoreAllMocks());

  it("speaks once when a focused button becomes pending", async () => {
    const announce = spy();
    const { container, rerender } = render(Button, { props: { pending: false, children: label } });
    const el = root(container);
    el.focus();
    await rerender({ pending: true, children: label });
    expect(announce.mock.calls).toEqual([["Working…", { from: el }]]);
  });

  it("stays silent for a button that was neither focused nor pressed", async () => {
    const announce = spy();
    const { rerender } = render(Button, { props: { pending: false, children: label } });
    await rerender({ pending: true, children: label });
    expect(announce).not.toHaveBeenCalled();
  });

  it("speaks for a press that did not focus the button", async () => {
    const announce = spy();
    const { container, rerender } = render(Button, { props: { pending: false, children: label } });
    const el = root(container);
    await fireEvent.click(el);
    expect(document.activeElement).not.toBe(el);
    await rerender({ pending: true, children: label });
    expect(announce).toHaveBeenCalledTimes(1);
  });

  it("forgets a press after two seconds, and never counts a gated one", async () => {
    vi.useFakeTimers();
    const announce = spy();
    const late = render(Button, { props: { pending: false, children: label } });
    await fireEvent.click(root(late.container));
    vi.advanceTimersByTime(2000);
    await late.rerender({ pending: true, children: label });
    cleanup();
    const gated = render(Button, { props: { pending: false, gated: true, children: label } });
    await fireEvent.click(root(gated.container));
    await gated.rerender({ pending: true, gated: false, children: label });
    expect(announce).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it("speaks once per start, not for other changes while pending", async () => {
    const announce = spy();
    const { container, rerender } = render(Button, { props: { pending: false, children: label } });
    root(container).focus();
    await rerender({ pending: true, children: label });
    await rerender({ pending: true, variant: "secondary", children: label });
    expect(announce).toHaveBeenCalledTimes(1);
    await rerender({ pending: false, children: label });
    await rerender({ pending: true, children: label });
    expect(announce).toHaveBeenCalledTimes(2);
  });

  it("takes the word from the context's pack, or from `messages`", async () => {
    const announce = spy();
    const context = new Map([[AURORA_CONTEXT_KEY, createAuroraContext({ messages: { form: formMessagesDe } })]]);
    const packed = render(Button, { props: { pending: false, children: label }, context });
    root(packed.container).focus();
    await packed.rerender({ pending: true, children: label });
    expect(announce.mock.lastCall?.[0]).toBe("Wird ausgeführt …");
    cleanup();
    const own = { pending: false, messages: { pending: "Sending" }, children: label };
    const mine = render(Button, { props: own, context });
    root(mine.container).focus();
    await mine.rerender({ ...own, pending: true });
    expect(announce.mock.lastCall?.[0]).toBe("Sending");
  });

  it("ends with the done label alone, or with nothing", async () => {
    const announce = spy();
    const props = { pending: false, done: false, doneLabel: "Booked", children: label };
    const { container, rerender } = render(Button, { props });
    root(container).focus();
    await rerender({ ...props, pending: true });
    await rerender({ ...props, done: true });
    expect(announce.mock.calls.map((c) => c[0])).toEqual(["Working…", "Booked"]);
    await rerender({ ...props, pending: true });
    announce.mockClear();
    await rerender(props);
    expect(announce).not.toHaveBeenCalled();
  });
});

describe("Button press", () => {
  const css = readFileSync(join(__dirname, "button.css"), "utf8");
  const layer = /\[data-button-size\]:not\(([^)]*)\):is\(:active, \[data-pressed\]\):not\(([^)]*)\)/;

  it("tints every look but the primary, warn and the links with one layer, and no look sets its own active ground", () => {
    // Those four press in a way of their own: the primary's shade, the hover ring, the underline.
    const without = [...layer.exec(css)![1]!.matchAll(/data-look="([\w-]+)"/g)].map(([, look]) => look);
    expect(without).toEqual(["primary", "warn-subtle", "link", "link-critical"]);
    expect(buttonVariants({ variant: "secondary", tone: "warn" })).toContain("active:ring-1");
    for (const tone of ["neutral", "critical"] as const)
      expect(buttonVariants({ variant: "link", tone })).toContain("active:underline");
    // Both knobs of the layer, and the app's own step before the look's.
    expect(css.replace(/\s+/g, " ")).toContain(
      "var(--_press-ink, currentColor) var(--button-press-mix, var(--_press-mix, var(--au-state-press-mix)))",
    );
    for (const variant of BUTTON_VARIANTS)
      for (const tone of ["neutral", "critical", "warn", "success"] as const)
        // A Button must not get both: the one active fill left is for an element of one's own.
        expect(buttonVariants({ variant, tone }), `${variant} ${tone}`).not.toMatch(/(?<!not-data-\[button-size\]:)active:bg-\[color-mix/);
    expect(buttonVariants({ variant: "ghost", tone: "critical" })).toContain("not-data-[button-size]:active:bg-[color-mix");
  });

  it("never tints what never presses", () => {
    const excluded = layer.exec(css)![2]!;
    for (const state of [":disabled", '[aria-disabled="true"]', "[data-gate]", "[data-done]"])
      expect(excluded).toContain(state);
    // A popup trigger must not move; it still tints.
    expect(excluded).not.toContain("aria-haspopup");
  });

  it("presses a small IconButton deeper, a large one like a Button", () => {
    const press = "[--press-scale:var(--press-scale-icon)]";
    for (const [size, deeper] of [["sm", true], ["md", true], ["lg", false], ["xl", false]] as const) {
      const { container } = render(IconButton, { props: { size, icon: Download, "aria-label": "Export" } });
      expect(root(container).classList.contains(press), size).toBe(deeper);
      cleanup();
    }
    expect(readFileSync(join(__dirname, "../../../styles/motion.css"), "utf8")).toMatch(/--press-scale-icon: 0\.96;/);
  });
});

describe("Button corners", () => {
  it("lg and xl take the surface radius, sm and md the control radius", () => {
    for (const variant of BUTTON_VARIANTS)
      for (const size of BUTTON_SIZES) {
        const el = root(render(Button, { props: { variant, size } }).container);
        const radii = [...el.classList].filter((c) => c.startsWith("rounded-"));
        expect(radii, `${variant}/${size}`).toEqual([size === "lg" || size === "xl" ? "rounded-surface" : "rounded-control"]);
        cleanup();
      }
  });

  it("no size writes a radius of its own", () => {
    for (const size of BUTTON_SIZES)
      expect(buttonVariants({ size }), size).not.toMatch(/rounded-\[/);
  });
});
