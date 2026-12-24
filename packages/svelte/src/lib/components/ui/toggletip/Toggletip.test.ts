import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/svelte";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { de } from "../../../locales/de/index.js";
import { en } from "../../../locales/en/index.js";
import Host from "./Toggletip.test.svelte";

afterEach(() => cleanup());

const trigger = () => document.querySelector<HTMLElement>('[data-slot="toggletip-trigger"]')!;
const status = () => document.querySelector<HTMLElement>('[data-slot="toggletip-status"]')!;
const bubble = () => document.querySelector<HTMLElement>('[data-slot="toggletip-content"]');
const MESSAGE = "The hourly rate excludes tax.";

async function open() {
  await fireEvent.click(trigger());
  await waitFor(() => expect(bubble()).toBeTruthy());
}

describe("Toggletip", () => {
  it("names the trigger and has the status region from the first render", () => {
    render(Host);
    expect(screen.getByRole("button", { name: "More information" })).toBe(trigger());
    expect(trigger().getAttribute("aria-expanded")).toBe("false");
    expect(trigger().hasAttribute("aria-haspopup")).toBe(false);
    expect(status().getAttribute("role")).toBe("status");
    expect(status().textContent).toBe("");
    // The region sits beside the trigger, not inside the bubble or the button.
    expect(status().parentElement).toBe(trigger().parentElement);
    expect(bubble()).toBeNull();
  });

  it("takes its name from a message override and from aria-label", () => {
    render(Host, { props: { messages: { trigger: "Details" } } });
    expect(trigger().getAttribute("aria-label")).toBe("Details");
    cleanup();
    render(Host, { props: { label: "About the hourly rate" } });
    expect(trigger().getAttribute("aria-label")).toBe("About the hourly rate");
  });

  it("reads right to left with the app, although the bubble stands outside of it", async () => {
    render(Host, { props: { dir: "rtl" } });
    await open();
    expect(bubble()!.closest('[data-slot="aurora-root"]')).toBeNull();
    expect(bubble()!.getAttribute("dir")).toBe("rtl");
    cleanup();
    // Left to right it says nothing, so a page that is right to left by itself wins.
    render(Host);
    await open();
    expect(bubble()!.hasAttribute("dir")).toBe(false);
  });

  it("speaks the message through the status region one frame after opening, and empties it on close", async () => {
    render(Host);
    await open();
    expect(trigger().getAttribute("aria-expanded")).toBe("true");
    expect(status().textContent).toBe("");
    await waitFor(() => expect(status().textContent).toBe(MESSAGE));
    expect(bubble()!.getAttribute("aria-hidden")).toBe("true");
    await fireEvent.click(trigger());
    await waitFor(() => expect(status().textContent).toBe(""));
    // A second open speaks again.
    await open();
    await waitFor(() => expect(status().textContent).toBe(MESSAGE));
  });

  it("keeps focus on the trigger when it opens", async () => {
    render(Host);
    trigger().focus();
    await open();
    expect(document.activeElement).toBe(trigger());
  });

  it("closes on Escape and gives focus back to the trigger", async () => {
    render(Host);
    trigger().focus();
    await open();
    await fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(bubble()).toBeNull());
    expect(document.activeElement).toBe(trigger());
  });

  // Some 10 to 25 ms after the opening bits-ui loses the press itself; its click closes the bubble all the same.
  it.each([0, 10, 20, 30])("closes on a press outside, %i ms after it opened, and leaves focus where the press put it", async (wait) => {
    render(Host);
    trigger().focus();
    await open();
    const after = screen.getByTestId("after");
    if (wait) await new Promise((r) => setTimeout(r, wait));
    // happy-dom lays nothing out, so say where the press landed.
    await fireEvent.pointerDown(after, { clientX: 600, clientY: 600, button: 0, pointerType: "mouse" });
    // The browser focuses what was pressed before the bubble closes.
    after.focus();
    after.click();
    await waitFor(() => expect(bubble()).toBeNull());
    await new Promise((r) => setTimeout(r, 30));
    expect(document.activeElement).toBe(after);
  });

  it("closes on a tap elsewhere whose click comes before any timer has run", async () => {
    const onOpenChange = vi.fn();
    render(Host, { props: { onOpenChange } });
    await open();
    const after = screen.getByTestId("after");
    await new Promise((r) => setTimeout(r, 30));
    // A busy page: the finger is down and up again within one task.
    after.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: 600, clientY: 600, pointerType: "touch" }));
    after.focus();
    after.click();
    await waitFor(() => expect(bubble()).toBeNull());
    expect(document.activeElement).toBe(after);
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  });

  it("stays open on a click in the bubble", async () => {
    render(Host);
    await open();
    bubble()!.click();
    await new Promise((r) => setTimeout(r, 30));
    expect(bubble()).toBeTruthy();
  });

  it("a press on the trigger closes it and keeps focus there", async () => {
    render(Host);
    trigger().focus();
    await open();
    await fireEvent.click(trigger());
    await waitFor(() => expect(bubble()).toBeNull());
    expect(document.activeElement).toBe(trigger());
  });

  it("closes when Tab moves on from the trigger", async () => {
    render(Host);
    trigger().focus();
    await open();
    await fireEvent.keyDown(trigger(), { key: "Tab" });
    await waitFor(() => expect(bubble()).toBeNull());
  });

  it("is reachable through its one link, which keeps the bubble in the accessibility tree", async () => {
    render(Host, { props: { link: true } });
    trigger().focus();
    await open();
    await waitFor(() => expect(bubble()!.hasAttribute("aria-hidden")).toBe(false));
    await fireEvent.keyDown(trigger(), { key: "Tab" });
    expect(document.activeElement).toBe(bubble()!.querySelector("a"));
    await fireEvent.keyDown(document.activeElement!, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(trigger());
  });

  it("warns once the bubble holds controls", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(Host, { props: { extra: true } });
    await open();
    await waitFor(() =>
      expect(warn).toHaveBeenCalledWith(expect.stringContaining("Popover")),
    );
    warn.mockRestore();
  });

  it("reports changes through onOpenChange", async () => {
    const onOpenChange = vi.fn();
    render(Host, { props: { onOpenChange } });
    await open();
    expect(onOpenChange).toHaveBeenCalledWith(true);
    await fireEvent.click(trigger());
    await waitFor(() => expect(onOpenChange).toHaveBeenLastCalledWith(false));
  });

  it("stays anchored: the bubble is never a sheet", async () => {
    render(Host);
    await open();
    expect(bubble()!.getAttribute("data-presentation")).toBeNull();
    expect(bubble()!.closest("[data-vaul-drawer]")).toBeNull();
  });

  it("sizes the trigger by the size scale", () => {
    render(Host, { props: { size: "xl" } });
    expect(trigger().getAttribute("data-size")).toBe("xl");
  });

  it("names the touch target on the trigger only where the caller does", () => {
    render(Host);
    expect(trigger().hasAttribute("data-touch-target")).toBe(false);
    cleanup();
    render(Host, { props: { touchTarget: "box" } });
    expect(trigger().getAttribute("data-touch-target")).toBe("box");
  });

  it("keeps the circle's own box under a coarse pointer unless a box is asked for", () => {
    const css = readFileSync(resolve(__dirname, "toggletip.css"), "utf8");
    const coarse = css.slice(css.indexOf("@media (any-pointer: coarse)"), css.indexOf("@media (hover: hover)"));
    const rule = (selector: string) => coarse.slice(coarse.indexOf(`${selector} {`)).split("}")[0];
    expect(rule('[data-slot="toggletip-trigger"]')).toContain(
      "--_box: max(var(--_d), var(--au-toggletip-touch-box, 0px));",
    );
    expect(rule('[data-touch-target="overlay"]')).toContain("--_box: var(--_d);");
    expect(rule('[data-touch-target="box"]')).toContain("--_box: max(var(--_d), var(--au-hit-min, 44px));");
  });

  it("keeps its glyph's size inside a field that sizes the icons in its slots", () => {
    render(Host);
    expect(trigger().querySelector("svg")!.getAttribute("style")).toMatch(/width: 14px; height: 14px/);
  });

  it("draws one i with a foot and a flag, in the middle of the circle at every size", () => {
    const circles = { sm: 16, md: 20, lg: 24, xl: 32 } as const;
    const letter = "M8.45 9.05h1.65v5.1M8.3 14.2h3.6";
    const stems = { sm: "M6.75 7.5H8v4M6.5 11.5h3", md: letter, lg: letter, xl: letter } as const;
    for (const size of ["sm", "md", "lg", "xl"] as const) {
      render(Host, { props: { size } });
      expect(trigger().querySelectorAll("svg")).toHaveLength(1);
      const svg = trigger().querySelector("svg")!;
      expect(svg.getAttribute("data-glyph")).toBe("info-letter");
      expect(svg.children).toHaveLength(2);
      const stem = svg.querySelector("path")!;
      expect(stem.getAttribute("d")).toBe(stems[size]);

      // The drawing's box, from the dot down to the foot, against the middle of the circle.
      const half = Number(stem.getAttribute("stroke-width")) / 2;
      const dot = svg.querySelector("circle")!;
      const of = (name: string) => Number(dot.getAttribute(name));
      const xs = [of("cx") - of("r"), of("cx") + of("r")];
      const ys = [of("cy") - of("r"), of("cy") + of("r")];
      let [x, y] = [0, 0];
      for (const [, command, numbers] of stems[size].matchAll(/([MHhv])([\d. ]+)/g)) {
        const [a = 0, b = 0] = numbers!.trim().split(" ").map(Number);
        if (command === "M") [x, y] = [a, b];
        else if (command === "H") x = a;
        else if (command === "h") x += a;
        else y += a;
        xs.push(x - half, x + half);
        ys.push(y - half, y + half);
      }
      const [left = 0, top = 0, width = 0] = svg.getAttribute("viewBox")!.split(" ").map(Number);
      const px = Number(/width: (\d+)px/.exec(svg.getAttribute("style")!)![1]) / width;
      const off = (all: number[], start: number) =>
        ((Math.min(...all) + Math.max(...all)) / 2 - start - width / 2) * px;
      expect(Math.abs(off(xs, left))).toBeLessThanOrEqual(0.25);
      expect(Math.abs(off(ys, top))).toBeLessThanOrEqual(0.25);
      // Drawn to the circle's scale: 20 units across it, 16 at 16px.
      expect(circles[size] / px).toBeCloseTo(size === "sm" ? 16 : 20, 1);
      cleanup();
    }
  });

  it("wears a ring unless a look is named", () => {
    render(Host);
    expect(trigger().getAttribute("data-variant")).toBe("outline");
    cleanup();
    render(Host, { props: { variant: "solid" } });
    expect(trigger().getAttribute("data-variant")).toBe("solid");
  });

  it("keeps a colour of the app's own under a pointer and while open", () => {
    const css = readFileSync(resolve(__dirname, "toggletip.css"), "utf8");
    const rule = (selector: string) =>
      css.slice(css.indexOf(`${selector} {`)).split("}")[0]!;
    const mark = '[data-slot="toggletip-trigger"]';
    expect(rule(`${mark}:hover`)).toContain("var(--au-toggletip-mark-ink, ");
    expect(rule(`${mark}:hover::before`)).toContain("var(--_own-hover, ");
    expect(rule(`${mark}:hover::before`)).toContain("var(--au-toggletip-mark-edge, ");
    expect(rule(`${mark}[data-state="open"]`)).toContain("var(--au-toggletip-mark-ink-open, ");
    expect(rule(`${mark}[data-state="open"]::before`)).toContain("var(--au-toggletip-mark-open, ");
  });

  it("opens above the mark, with a tip that lets a tap through and stays out of the spoken message", async () => {
    render(Host);
    await open();
    expect(bubble()!.getAttribute("data-side")).toBe("top");
    const tip = bubble()!.querySelector<HTMLElement>('[data-slot="toggletip-pointer"]')!;
    expect(tip.querySelector("svg")!.getAttribute("aria-hidden")).toBe("true");
    await waitFor(() => expect(status().textContent).toBe(MESSAGE));
    const css = readFileSync(resolve(__dirname, "toggletip.css"), "utf8");
    const rule = css.slice(css.indexOf('[data-slot="toggletip-pointer"] {')).split("}")[0];
    expect(rule).toContain("pointer-events: none;");
  });

  it("keeps the tip's foot on the straight edge beside one line of text", async () => {
    render(Host, { props: { side: "end" } });
    await open();
    const tip = bubble()!.querySelector<HTMLElement>('[data-slot="toggletip-pointer"]')!;
    const css = readFileSync(resolve(__dirname, "toggletip.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const feet = [...css.matchAll(/([^{}]+)::before\s*\{[^}]*clip-path: path\(\s*"M(\d+) 0H(\d+)/g)];
    // The last rule that matches the rendered tip is the one it wears.
    const [, , from, to] = feet.filter(([, selector]) => tip.matches(selector.trim())).at(-1)!;
    // One line: 18 of text and 12 of padding above and below, less two corners of 14.
    expect(Number(to) - Number(from)).toBeLessThanOrEqual(18 + 2 * 12 - 2 * 14);
    expect(Number(from) + Number(to)).toBe(22);
  });

  it("draws the circle apart from the button's box, so an open box of 44px stays a circle of 20", () => {
    const css = readFileSync(resolve(__dirname, "toggletip.css"), "utf8");
    const rules = css.split("}").map((r) => r.trim());
    const painted = rules.filter(
      (r) => /background(?:-color)?:(?! none)/.test(r) && r.includes('"toggletip-trigger"'),
    );
    expect(painted.length).toBeGreaterThan(2);
    for (const rule of painted) expect(rule.split("{")[0]).toContain("::before");
  });

  it("grows the tap target to the shared hit floor token", () => {
    render(Host);
    expect(trigger().classList.contains("hit-area")).toBe(true);
    expect(trigger().classList.contains("[--hit-min:var(--au-hit-min,44px)]")).toBe(true);
  });
});

describe("Toggletip messages", () => {
  it("has English and German words for the trigger", () => {
    expect(en.toggletip.trigger).toBe("More information");
    expect(de.toggletip.trigger).toBe("Mehr Informationen");
  });
});
