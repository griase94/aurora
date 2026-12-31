import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import { flushSync, tick } from "svelte";
import { ITEMS } from "../bottom-nav/bottom-nav.test.fixtures.js";
import { memoryRouter } from "../_shared/aurora-router.js";

const trap = vi.hoisted(() => ({
  attach: vi.fn(),
  destroy: vi.fn(),
  initial: null as (() => HTMLElement | null) | null,
}));
vi.mock("../../../actions/focus-trap.js", () => ({
  focusTrap: (node: HTMLElement, options?: { initial?: () => HTMLElement | null }) => {
    trap.attach(node);
    trap.initial = options?.initial ?? null;
    return { destroy: trap.destroy };
  },
}));

const { default: Host } = await import("./app-shell.test.svelte");
const { claimInsets, editable, keyboardHeld, keyboardOpen } = await import("./shell-state.js");

const at = (path: string) => new URL(path, "https://app.example.test");
let shellWidth = 390;
/** The raised action's top edge, relative to the bar's top edge at 0. */
let actionTop = 0;
/** The banner's height: 0 is an offline banner with nothing to say. */
let bannerHeight = 0;
const observers: Array<() => void> = [];

beforeEach(() => {
  shellWidth = 390;
  actionTop = 0;
  bannerHeight = 0;
  trap.attach.mockClear();
  trap.destroy.mockClear();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private cb: () => void) {
        observers.push(() => this.cb());
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const slot = this.getAttribute("data-slot");
    const w = slot === "app-shell" ? shellWidth : slot === "app-shell-nav-panel" ? 96 : 0;
    const h = slot === "app-shell-topbar" ? 56 : slot === "app-shell-bottom-bar" ? 64 : slot === "app-shell-banner" ? bannerHeight : 0;
    const top = this.dataset.testid === "action" ? actionTop : 0;
    return { width: w, height: h, top, left: 0, right: w, bottom: top + h, x: 0, y: top, toJSON() {} } as DOMRect;
  });
});
afterEach(() => {
  cleanup();
  observers.length = 0;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const shell = () => document.querySelector<HTMLElement>('[data-slot="app-shell"]')!;
const css = (name: string) => document.documentElement.style.getPropertyValue(name);

describe("AppShell in the browser", () => {
  it("measures its width into the mode and the slot state", async () => {
    shellWidth = 420;
    render(Host, { props: { items: ITEMS, url: at("/"), bottomItems: ["home", "jobs", "schedule"] } });
    await tick();
    expect(shell().dataset.navigation).toBe("bottom");
    expect(document.querySelector('[data-testid="actions"]')!.getAttribute("data-max")).toBe("2");
    expect(document.querySelector('[data-testid="search"]')!.getAttribute("data-icon-only")).toBe("true");
    shellWidth = 380;
    observers.forEach((fn) => fn());
    flushSync();
    expect(document.querySelector('[data-testid="actions"]')!.getAttribute("data-max")).toBe("1");
    shellWidth = 900;
    observers.forEach((fn) => fn());
    flushSync();
    expect(shell().dataset.navigation).toBe("rail");
    expect(document.querySelector('[data-testid="foot"]')!.getAttribute("data-layout")).toBe("rail");
    shellWidth = 1280;
    observers.forEach((fn) => fn());
    flushSync();
    expect(shell().dataset.navigation).toBe("sidebar");
  });

  it("writes the insets to html and removes them on destroy", async () => {
    const { unmount } = render(Host, { props: { items: ITEMS, url: at("/"), bottomItems: ["home", "jobs", "schedule"] } });
    await tick();
    expect(css("--au-app-shell-inset-top")).toBe("56px");
    expect(css("--au-app-shell-inset-bottom")).toBe("64px");
    expect(css("--au-app-shell-inset-start")).toBe("0px");
    shellWidth = 900;
    observers.forEach((fn) => fn());
    flushSync();
    expect(css("--au-app-shell-inset-start")).toBe("96px");
    expect(css("--au-app-shell-inset-bottom")).toBe("0px");
    unmount();
    expect(css("--au-app-shell-inset-top")).toBe("");
    expect(css("--au-app-shell-inset-start")).toBe("");
  });

  it("publishes --tabbar-h and --fab-overhang while the bar shows, 0px otherwise, and removes them on destroy", async () => {
    actionTop = -20;
    const { unmount } = render(Host, { props: { items: ITEMS, url: at("/"), bottomItems: ["home", "jobs", "schedule"] } });
    await tick();
    expect(css("--tabbar-h")).toBe("64px");
    expect(css("--fab-overhang")).toBe("20px");
    expect(css("--au-app-shell-inset-bottom")).toBe("84px");
    shellWidth = 1280;
    observers.forEach((fn) => fn());
    flushSync();
    expect(css("--tabbar-h")).toBe("0px");
    expect(css("--fab-overhang")).toBe("0px");
    unmount();
    expect(css("--tabbar-h")).toBe("");
    expect(css("--fab-overhang")).toBe("");
  });

  it("measures --fab-overhang again when the centre action is added or removed after mount", async () => {
    actionTop = -20;
    const { rerender } = render(Host, {
      props: { items: ITEMS, url: at("/"), bottomItems: ["home", "jobs", "schedule"], withAction: false },
    });
    await tick();
    expect(css("--fab-overhang")).toBe("0px");
    await rerender({ withAction: true });
    flushSync();
    expect(css("--fab-overhang")).toBe("20px");
    await rerender({ withAction: false });
    flushSync();
    expect(css("--fab-overhang")).toBe("0px");
  });

  it("measures --fab-overhang again when the centre action's look changes", async () => {
    const { rerender } = render(Host, {
      props: { items: ITEMS, url: at("/"), bottomItems: ["home", "jobs", "schedule"], actionLook: "seated" },
    });
    await tick();
    expect(css("--fab-overhang")).toBe("0px");
    actionTop = -20;
    await rerender({ actionLook: "raised" });
    flushSync();
    expect(css("--fab-overhang")).toBe("20px");
  });

  it("keeps one ResizeObserver while the keyboard state changes", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("coarse"), media: q, addEventListener() {}, removeEventListener() {} }));
    render(Host, { props: { items: ITEMS, url: at("/"), bottomItems: ["home", "jobs", "schedule"] } });
    await tick();
    const built = observers.length;
    const field = document.querySelector<HTMLInputElement>('[data-testid="field"]')!;
    field.focus();
    flushSync();
    expect(document.querySelector('[data-slot="app-shell-bottom-bar"]')!.hasAttribute("data-hidden")).toBe(true);
    field.remove();
    document.dispatchEvent(new FocusEvent("focusin"));
    flushSync();
    expect(observers.length).toBe(built);
  });

  it("with scroll=main the bar is in flow and publishes no bottom inset", async () => {
    render(Host, { props: { items: ITEMS, url: at("/"), bottomItems: ["home", "jobs", "schedule"], scroll: "main" } });
    await tick();
    expect(css("--au-app-shell-inset-bottom")).toBe("0px");
  });

  describe("the page's title in the top bar", () => {
    interface Watch {
      options: IntersectionObserverInit;
      el: Element | null;
      done: boolean;
      say: (...bottoms: number[]) => void;
    }
    const watches: Watch[] = [];
    /** The heading's height: 0 is one that is not drawn. */
    let height = 30;
    const live = () => watches.filter((w) => !w.done);
    const title = () => document.querySelector<HTMLElement>('[data-slot="app-shell-title"]');
    const home = () => document.querySelector('[data-slot="app-shell-topbar"] [data-slot="app-shell-home"]')!;
    /** A heading whose lower edge stands at each of `bottoms` in turn, under a bar of 56 px. */
    const say = (...bottoms: number[]) => {
      live()[0]!.say(...bottoms);
      flushSync();
    };

    beforeEach(() => {
      watches.length = 0;
      height = 30;
      vi.stubGlobal(
        "IntersectionObserver",
        class {
          mine: Watch;
          constructor(cb: (entries: unknown[]) => void, options: IntersectionObserverInit) {
            this.mine = {
              options,
              el: null,
              done: false,
              say: (...bottoms) =>
                cb(bottoms.map((bottom) => ({ isIntersecting: bottom > 56, rootBounds: { top: 56 }, boundingClientRect: { bottom, height } }))),
            };
            watches.push(this.mine);
          }
          observe(el: Element) {
            this.mine.el = el;
          }
          disconnect() {
            this.mine.done = true;
          }
        },
      );
    });

    it("shows it once the heading is under the bar, in the brand's place, and leaves the heading alone", async () => {
      render(Host, { props: { items: ITEMS, url: at("/"), title: "Open jobs" } });
      await tick();
      expect(live()).toHaveLength(1);
      // The document as the root: the default one would be the outermost window.
      expect(live()[0]!.options.root).toBe(document);
      expect(live()[0]!.options.rootMargin).toBe("-56px 0px 0px 0px");
      expect(title()!.hasAttribute("data-shown")).toBe(false);
      say(20);
      expect(title()!.dataset.title).toBe("Open jobs");
      expect(title()!.hasAttribute("data-shown")).toBe(true);
      expect(title()!.getAttribute("aria-hidden")).toBe("true");
      expect(title()!.textContent).toBe("");
      expect(home().hasAttribute("inert")).toBe(true);
      // A fast scroll reports several at once: the last one counts.
      say(20, 200);
      expect(title()!.hasAttribute("data-shown")).toBe(false);
      expect(home().hasAttribute("inert")).toBe(false);
    });

    it("does not take a heading that is not drawn, or one outside the scroller, for scrolled away", async () => {
      const { unmount } = render(Host, { props: { items: ITEMS, url: at("/"), title: "Open jobs" } });
      await tick();
      height = 0;
      say(0);
      expect(title()!.hasAttribute("data-shown")).toBe(false);
      unmount();
      watches.length = 0;
      render(Host, { props: { items: ITEMS, url: at("/"), bannerTitle: "Offline", scroll: "main" } });
      await tick();
      expect(live().length).toBe(0);
      expect(title()!.hasAttribute("data-shown")).toBe(false);
    });

    it("leaves the home link its focus when the title takes its place", async () => {
      render(Host, { props: { items: ITEMS, url: at("/"), title: "Open jobs" } });
      await tick();
      const link = home() as HTMLElement;
      link.focus();
      say(20);
      expect(title()!.hasAttribute("data-shown")).toBe(true);
      expect(link.hasAttribute("inert")).toBe(false);
      document.querySelector<HTMLElement>('[data-testid="search"]')!.focus();
      flushSync();
      expect(link.hasAttribute("inert")).toBe(true);
    });

    it("goes from one title to the next without a gap, and forgets a page that is left", async () => {
      const { rerender } = render(Host, { props: { items: ITEMS, url: at("/"), title: "Job 1041" } });
      await tick();
      say(20);
      const before = watches.length;
      await rerender({ title: "Job 1042" });
      flushSync();
      expect(title()!.dataset.title).toBe("Job 1042");
      expect(title()!.hasAttribute("data-shown")).toBe(true);
      expect(watches.length).toBe(before);
      // The next page comes before the last one leaves: its title counts, from its own top.
      await rerender({ nextTitle: "Schedule" });
      flushSync();
      expect(title()!.dataset.title).toBe("Schedule");
      expect(title()!.hasAttribute("data-shown")).toBe(false);
      await rerender({ title: undefined });
      flushSync();
      expect(title()!.dataset.title).toBe("Schedule");
      expect(live().length).toBe(1);
    });

    it("shows no title while the page holds it, and looks again when it lets go", async () => {
      const { rerender } = render(Host, { props: { items: ITEMS, url: at("/"), title: "Members", held: false } });
      await tick();
      say(20);
      expect(title()!.hasAttribute("data-shown")).toBe(true);
      await rerender({ held: true });
      flushSync();
      expect(title()!.hasAttribute("data-shown")).toBe(false);
      // The words stay for the way out.
      expect(title()!.dataset.title).toBe("Members");
      expect(live()).toHaveLength(0);
      await rerender({ held: false });
      flushSync();
      // What the last watch said no longer counts.
      expect(title()!.hasAttribute("data-shown")).toBe(false);
      expect(live()).toHaveLength(1);
      say(20);
      expect(title()!.hasAttribute("data-shown")).toBe(true);
      await rerender({ held: true, titleInBar: "always" });
      flushSync();
      expect(title()!.hasAttribute("data-shown")).toBe(false);
    });

    it("watches main where main scrolls, and nothing for always and never", async () => {
      const { rerender } = render(Host, { props: { items: ITEMS, url: at("/"), title: "Open jobs", scroll: "main" } });
      await tick();
      expect(live()[0]!.options.root).toBe(document.querySelector("main"));
      expect(live()[0]!.options.rootMargin).toBe("0px 0px 0px 0px");
      await rerender({ titleInBar: "always" });
      flushSync();
      expect(live()).toHaveLength(0);
      expect(title()!.hasAttribute("data-shown")).toBe(true);
      await rerender({ titleInBar: "never" });
      flushSync();
      expect(title()).toBeNull();
      expect(home().hasAttribute("inert")).toBe(false);
    });

    describe("a title that stands in the bar only", () => {
      const heading = (text: string) => [...document.querySelectorAll("h1")].find((el) => el.textContent === text)!;
      /** The heading or a box around it is out of sight. */
      const drawn = (text: string) => heading(text).closest(".away") === null;
      const resize = (width: number) => {
        shellWidth = width;
        observers.forEach((fn) => fn());
        flushSync();
      };

      it("shows it at rest, watches nothing, and keeps one heading in a header that takes no room", async () => {
        render(Host, { props: { items: ITEMS, url: at("/"), title: "Overview", titlePlacement: "bar" } });
        await tick();
        expect(title()!.dataset.title).toBe("Overview");
        expect(title()!.hasAttribute("data-shown")).toBe(true);
        expect(home().hasAttribute("inert")).toBe(true);
        expect(live()).toHaveLength(0);
        expect(document.querySelectorAll("h1")).toHaveLength(1);
        expect(document.querySelector('main [data-slot="page-header"]')!.classList.contains("away")).toBe(true);
      });

      it.each([{ titleInBar: "never" as const }, { navigation: "top" as const }])("is drawn on the page where the bar takes none: %o", async (props) => {
        render(Host, { props: { items: ITEMS, url: at("/"), title: "Overview", titlePlacement: "bar", ...props } });
        await tick();
        expect(title()).toBeNull();
        expect(drawn("Overview")).toBe(true);
      });

      it("is a pane's own business at another heading level: nothing is handed over", async () => {
        render(Host, { props: { items: ITEMS, url: at("/"), title: "Details", titlePlacement: "bar", headingLevel: 2, titleInBar: "always" } });
        await tick();
        expect(title()!.dataset.title).toBe("");
        expect(title()!.hasAttribute("data-shown")).toBe(false);
        expect(document.querySelector("main h2")!.closest(".away")).toBeNull();
      });

      it("moves with the shell's prop", async () => {
        const { rerender } = render(Host, { props: { items: ITEMS, url: at("/"), title: "Overview", titlePlacement: "bar" } });
        await tick();
        const el = heading("Overview");
        await rerender({ titleInBar: "never" });
        flushSync();
        expect(drawn("Overview")).toBe(true);
        await rerender({ titleInBar: "scrolled" });
        flushSync();
        expect(drawn("Overview")).toBe(false);
        expect(title()!.hasAttribute("data-shown")).toBe(true);
        // The heading itself stays the same element throughout.
        expect(heading("Overview")).toBe(el);
      });

      it("is drawn in a narrow sidebar shell with a scope, not beside an empty one", async () => {
        const { rerender } = render(Host, {
          props: { items: ITEMS, url: at("/"), navigation: "sidebar", title: "Overview", titlePlacement: "bar", about: "2026" },
        });
        await tick();
        flushSync();
        expect(drawn("Overview")).toBe(true);
        resize(480);
        expect(drawn("Overview")).toBe(false);
        expect(title()!.hasAttribute("data-shown")).toBe(true);
        resize(479);
        expect(drawn("Overview")).toBe(true);
        expect(title()!.hasAttribute("data-shown")).toBe(false);
        await rerender({ about: "" });
        resize(478);
        expect(drawn("Overview")).toBe(false);
        expect(title()!.hasAttribute("data-shown")).toBe(true);
      });

      it("keeps the bar beside a drawn title, whichever came first", async () => {
        const { rerender } = render(Host, { props: { items: ITEMS, url: at("/"), title: "Overview", titlePlacement: "bar" } });
        await tick();
        const inBar = (words: string) => {
          expect(title()!.dataset.title).toBe(words);
          expect(title()!.hasAttribute("data-shown")).toBe(true);
          expect(drawn(words)).toBe(false);
        };
        await rerender({ nextTitle: "Details" });
        flushSync();
        inBar("Overview");
        expect(drawn("Details")).toBe(true);
        // The other order: the drawn one was there first.
        await rerender({ title: undefined, nextTitle: undefined });
        await rerender({ title: "Jobs", titlePlacement: "page" });
        await rerender({ nextTitle: "Reports", nextPlacement: "bar" });
        flushSync();
        inBar("Reports");
        expect(drawn("Jobs")).toBe(true);
        // Once it leaves, the drawn one has the bar again, from its own top.
        await rerender({ nextTitle: undefined });
        flushSync();
        expect(title()!.dataset.title).toBe("Jobs");
        expect(title()!.hasAttribute("data-shown")).toBe(false);
      });

      it("of two the later one has the bar, and the page that leaves does not draw its title meanwhile", async () => {
        const { rerender } = render(Host, {
          props: { items: ITEMS, url: at("/"), title: "Overview", titlePlacement: "bar", nextTitle: "Reports", nextPlacement: "bar" },
        });
        await tick();
        flushSync();
        expect(title()!.dataset.title).toBe("Reports");
        expect([drawn("Overview"), drawn("Reports")]).toEqual([false, false]);
        await rerender({ nextPlacement: "page" });
        flushSync();
        expect(title()!.dataset.title).toBe("Overview");
        expect(title()!.hasAttribute("data-shown")).toBe(true);
        expect([drawn("Overview"), drawn("Reports")]).toEqual([false, true]);
        await rerender({ nextPlacement: "bar" });
        flushSync();
        await rerender({ nextTitle: undefined });
        flushSync();
        expect(title()!.dataset.title).toBe("Overview");
        expect(drawn("Overview")).toBe(false);
      });

      it("without words yet it leaves the bar to a drawn title", async () => {
        const { rerender } = render(Host, { props: { items: ITEMS, url: at("/"), title: "Jobs", nextTitle: "", nextPlacement: "bar" } });
        await tick();
        flushSync();
        expect(title()!.dataset.title).toBe("Jobs");
        await rerender({ nextTitle: "Overview" });
        flushSync();
        expect(title()!.dataset.title).toBe("Overview");
      });

      it("stays while another heading of the page holds its own title out of the bar", async () => {
        const { rerender } = render(Host, {
          props: { items: ITEMS, url: at("/"), title: "Members", held: false, nextTitle: "Overview", nextPlacement: "bar" },
        });
        await tick();
        for (const held of [true, false, true]) {
          await rerender({ held });
          flushSync();
          expect(title()!.dataset.title).toBe("Overview");
          expect(title()!.hasAttribute("data-shown")).toBe(true);
        }
      });

      it("changes places with a drawn title, also when the next page comes first, and never shows the brand between two of its kind", async () => {
        const { rerender } = render(Host, { props: { items: ITEMS, url: at("/"), title: "Overview", titlePlacement: "bar" } });
        await tick();
        const gaps: string[] = [];
        const seen = new MutationObserver(() => gaps.push(title()!.hasAttribute("data-shown") ? title()!.dataset.title! : "none"));
        seen.observe(title()!, { attributes: true });
        // To another one of its kind, which comes before the first one leaves.
        await rerender({ nextTitle: "Reports", nextPlacement: "bar" });
        flushSync();
        await rerender({ title: undefined });
        flushSync();
        await tick();
        expect(new Set(gaps)).toEqual(new Set(["Reports"]));
        seen.disconnect();
        // To a page that draws its title, from its own top.
        await rerender({ title: undefined, nextTitle: "Jobs", nextPlacement: "page" });
        flushSync();
        expect(title()!.hasAttribute("data-shown")).toBe(false);
        expect(live()).toHaveLength(1);
        say(20);
        expect(title()!.dataset.title).toBe("Jobs");
        expect(title()!.hasAttribute("data-shown")).toBe(true);
        // And back to one in the bar only.
        await rerender({ nextPlacement: "bar" });
        flushSync();
        expect(title()!.hasAttribute("data-shown")).toBe(true);
        expect(live()).toHaveLength(0);
      });
    });

    describe("with the way back", () => {
      const BACK = { href: "/jobs", label: "Jobs" };
      const arrow = () => document.querySelector<HTMLAnchorElement>('[data-slot="app-shell-back"]');
      let rects: ReturnType<typeof vi.spyOn>;
      beforeEach(() => {
        rects = vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([{}] as unknown as DOMRectList);
      });
      afterEach(() => rects.mockRestore());

      it("shows no arrow unless asked to, and then only once the heading is under the bar", async () => {
        const { rerender } = render(Host, { props: { items: ITEMS, url: at("/"), title: "Job 1042", back: BACK } });
        await tick();
        say(20);
        expect(arrow()).toBeNull();
        await rerender({ backInBar: "scrolled" });
        await tick();
        flushSync();
        observers.forEach((fn) => fn());
        flushSync();
        // The watch starts anew with the arrow, and says at once how it stands.
        say(20);
        expect(arrow()!.getAttribute("href")).toBe("/jobs");
        expect(arrow()!.getAttribute("aria-hidden")).toBe("true");
        expect(arrow()!.tabIndex).toBe(-1);
        say(200);
        expect(arrow()).toBeNull();
      });

      it("shows it without a title in the bar, and follows a new address", async () => {
        const { rerender } = render(Host, {
          props: { items: ITEMS, url: at("/"), title: "Job 1042", back: BACK, backInBar: "scrolled", titleInBar: "never" },
        });
        await tick();
        observers.forEach((fn) => fn());
        say(20);
        expect(title()).toBeNull();
        expect(arrow()).not.toBeNull();
        await rerender({ back: { href: "/jobs/open", label: "Open jobs" } });
        flushSync();
        expect(arrow()!.getAttribute("href")).toBe("/jobs/open");
      });

      it("watches the back link where the header has no title", async () => {
        render(Host, { props: { items: ITEMS, url: at("/"), back: BACK, backInBar: "scrolled" } });
        await tick();
        observers.forEach((fn) => fn());
        flushSync();
        expect(arrow()).toBeNull();
        say(20);
        expect(arrow()).not.toBeNull();
        expect(title()!.hasAttribute("data-shown")).toBe(false);
      });

      it("watches the back link under a title that stands in the bar only", async () => {
        const { rerender } = render(Host, {
          props: { items: ITEMS, url: at("/"), title: "Overview", titlePlacement: "bar", back: BACK, backInBar: "scrolled" },
        });
        await measure();
        expect(live().map((w) => w.el?.getAttribute("data-slot"))).toEqual(["page-header-back"]);
        expect(arrow()).toBeNull();
        sayOf(LINK, 20);
        expect(arrow()).not.toBeNull();
        expect(title()!.hasAttribute("data-shown")).toBe(true);
        sayOf(LINK, 200);
        expect(arrow()).toBeNull();
        expect(title()!.hasAttribute("data-shown")).toBe(true);
        // A drawn header that comes later brings neither its title nor its way.
        await rerender({ nextTitle: "Details", nextBack: { href: "/other", label: "Other" } });
        await measure();
        sayOf(LINK, 20);
        expect(title()!.dataset.title).toBe("Overview");
        expect(arrow()!.getAttribute("href")).toBe("/jobs");
        await rerender({ back: undefined });
        await measure();
        expect(arrow()).toBeNull();
        expect(live()).toHaveLength(0);
        await rerender({ nextTitle: undefined, nextBack: undefined, back: BACK });
        await measure();
        // Drawn again, its heading is what both wait for.
        await rerender({ titlePlacement: "page" });
        await measure();
        expect(live().map((w) => w.el?.tagName)).toEqual(["H1"]);
      });

      it("leaves the bar its title when a header without one comes later", async () => {
        const { rerender } = render(Host, { props: { items: ITEMS, url: at("/"), nextTitle: "Settings", backInBar: "scrolled" } });
        await tick();
        say(20);
        expect(title()!.dataset.title).toBe("Settings");
        await rerender({ back: BACK });
        await tick();
        flushSync();
        expect(title()!.dataset.title).toBe("Settings");
        expect(title()!.hasAttribute("data-shown")).toBe(true);
      });

      /** Says where the lower edge of one watched element stands. */
      const sayOf = (selector: string, bottom: number) => {
        const watch = live().find((w) => w.el?.matches(selector));
        expect(watch, selector).toBeDefined();
        watch!.say(bottom);
        flushSync();
      };
      const LINK = '[data-slot="page-header-back"]';
      const measure = async () => {
        await tick();
        observers.forEach((fn) => fn());
        flushSync();
      };

      it("takes the way back from a header without a title and the title from the list under it", async () => {
        render(Host, { props: { items: ITEMS, url: at("/"), title: "Members", held: false, back: BACK, backInBar: "scrolled" } });
        await measure();
        expect(live()).toHaveLength(2);
        // Each waits for its own element.
        sayOf(LINK, 20);
        expect(arrow()!.getAttribute("href")).toBe("/jobs");
        expect(title()!.dataset.title).toBe("Members");
        expect(title()!.hasAttribute("data-shown")).toBe(false);
        sayOf("h1", 20);
        expect(title()!.hasAttribute("data-shown")).toBe(true);
        expect(arrow()).not.toBeNull();
        sayOf(LINK, 200);
        expect(arrow()).toBeNull();
        expect(title()!.hasAttribute("data-shown")).toBe(true);
      });

      it("keeps the arrow while the page holds its title", async () => {
        const { rerender } = render(Host, {
          props: { items: ITEMS, url: at("/"), title: "Members", held: false, back: BACK, backInBar: "scrolled" },
        });
        await measure();
        sayOf(LINK, 20);
        sayOf("h1", 20);
        await rerender({ held: true });
        flushSync();
        expect(title()!.hasAttribute("data-shown")).toBe(false);
        expect(arrow()).not.toBeNull();
        await rerender({ held: false });
        flushSync();
        expect(title()!.hasAttribute("data-shown")).toBe(false);
        expect(arrow()).not.toBeNull();
        sayOf("h1", 20);
        expect(title()!.hasAttribute("data-shown")).toBe(true);
      });

      it("goes from a header with a way back to a list without one and on to a header, each from its own top", async () => {
        const { rerender } = render(Host, {
          props: { items: ITEMS, url: at("/"), title: "Job 1041", back: BACK, backInBar: "scrolled" },
        });
        await measure();
        // One heading for both is one watch.
        expect(live()).toHaveLength(1);
        sayOf("h1", 20);
        expect(arrow()).not.toBeNull();
        await rerender({ title: "Members", held: false, back: undefined });
        await measure();
        expect(title()!.dataset.title).toBe("Members");
        expect(title()!.hasAttribute("data-shown")).toBe(false);
        expect(arrow()).toBeNull();
        sayOf("h1", 20);
        expect(title()!.hasAttribute("data-shown")).toBe(true);
        expect(arrow()).toBeNull();
        await rerender({ title: "Job 1042", held: undefined, back: { href: "/members", label: "Members" } });
        await measure();
        expect(title()!.dataset.title).toBe("Job 1042");
        expect(title()!.hasAttribute("data-shown")).toBe(false);
        expect(arrow()).toBeNull();
        expect(live()).toHaveLength(1);
        sayOf("h1", 20);
        expect(arrow()!.getAttribute("href")).toBe("/members");
      });

      it("passes a plain press to the page's link, and leaves one with a modifier to the browser", async () => {
        const onBack = vi.fn((e: MouseEvent) => e.preventDefault());
        render(Host, { props: { items: ITEMS, url: at("/"), title: "Job 1042", back: BACK, onBack, backInBar: "scrolled" } });
        await tick();
        observers.forEach((fn) => fn());
        say(20);
        const press = (init: MouseEventInit) => {
          const e = new MouseEvent("click", { bubbles: true, cancelable: true, ...init });
          arrow()!.dispatchEvent(e);
          return e.defaultPrevented;
        };
        expect(press({})).toBe(true);
        expect(onBack).toHaveBeenCalledTimes(1);
        // Kept from navigating by the test, not by the shell.
        document.addEventListener("click", (e) => e.preventDefault(), { once: true });
        press({ metaKey: true });
        expect(onBack).toHaveBeenCalledTimes(1);
      });

      it("has none beside the links of the top model, or on a page without a way back", async () => {
        const { unmount } = render(Host, {
          props: { items: ITEMS, url: at("/"), title: "Job 1042", back: BACK, backInBar: "scrolled", navigation: "top" },
        });
        await tick();
        expect(live()).toHaveLength(0);
        unmount();
        watches.length = 0;
        render(Host, { props: { items: ITEMS, url: at("/"), title: "Jobs", backInBar: "scrolled" } });
        await tick();
        observers.forEach((fn) => fn());
        say(20);
        expect(arrow()).toBeNull();
      });
    });

    it("stays away from the links of the top model", async () => {
      render(Host, { props: { items: ITEMS, url: at("/"), title: "Open jobs", navigation: "top", titleInBar: "always" } });
      await tick();
      expect(title()).toBeNull();
    });
  });

  it("opens the drawer from More: a modal dialog, the rest inert, the trap attached only while open", async () => {
    render(Host, { props: { items: ITEMS, url: at("/"), bottomItems: ["home", "jobs", "schedule"] } });
    await tick();
    const panel = document.querySelector<HTMLElement>('[data-slot="app-shell-nav-panel"]')!;
    expect(panel.getAttribute("role")).toBeNull();
    expect(trap.attach).not.toHaveBeenCalled();
    document.querySelector<HTMLButtonElement>('[data-cell="more"]')!.click();
    flushSync();
    expect(panel.getAttribute("role")).toBe("dialog");
    expect(panel.getAttribute("aria-modal")).toBe("true");
    expect(shell().dataset.drawer).toBe("open");
    expect(trap.attach).toHaveBeenCalledWith(panel);
    for (const slot of ["app-shell-column", "app-shell-bottom-bar"])
      expect(document.querySelector(`[data-slot="${slot}"]`)!.hasAttribute("inert")).toBe(true);
    expect(document.querySelector('[data-testid="foot"]')!.getAttribute("data-layout")).toBe("drawer");
    panel.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    flushSync();
    expect(shell().dataset.drawer).toBe("closed");
    expect(trap.destroy).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[data-slot="app-shell-column"]')!.hasAttribute("inert")).toBe(false);
  });

  it("closes the drawer on a scrim click", async () => {
    render(Host, { props: { items: ITEMS, url: at("/"), navOpen: true } });
    await tick();
    expect(shell().dataset.navigation).toBe("drawer");
    expect(shell().dataset.drawer).toBe("open");
    document.querySelector<HTMLElement>('[data-slot="app-shell-scrim"]')!.click();
    flushSync();
    expect(shell().dataset.drawer).toBe("closed");
  });

  it("hides the bottom bar while a field in main has focus under a coarse pointer", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("coarse"), media: q, addEventListener() {}, removeEventListener() {} }));
    render(Host, { props: { items: ITEMS, url: at("/"), bottomItems: ["home", "jobs", "schedule"] } });
    await vi.runOnlyPendingTimersAsync();
    const bar = document.querySelector<HTMLElement>('[data-slot="app-shell-bottom-bar"]')!;
    const field = document.querySelector<HTMLInputElement>('[data-testid="field"]')!;
    field.focus();
    flushSync();
    expect(bar.hasAttribute("data-hidden")).toBe(true);
    expect(bar.hasAttribute("inert")).toBe(true);
    expect(css("--au-app-shell-inset-bottom")).toBe("0px");
    expect(css("--tabbar-h")).toBe("0px");
    field.blur();
    flushSync();
    expect(bar.hasAttribute("data-hidden")).toBe(true);
    vi.advanceTimersByTime(100);
    flushSync();
    expect(bar.hasAttribute("data-hidden")).toBe(false);
    vi.useRealTimers();
  });

  it("the hidden bar waits for a press to end, however long it is held", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("coarse"), media: q, addEventListener() {}, removeEventListener() {} }));
    render(Host, { props: { items: ITEMS, url: at("/"), bottomItems: ["home", "jobs", "schedule"] } });
    await vi.runOnlyPendingTimersAsync();
    const hidden = () => {
      flushSync();
      return document.querySelector('[data-slot="app-shell-bottom-bar"]')!.hasAttribute("data-hidden");
    };
    const pointer = (type: string, isPrimary = true) => document.dispatchEvent(Object.assign(new Event(type, { bubbles: true }), { isPrimary }));
    const button = document.createElement("button");
    document.querySelector('[data-slot="app-shell-main"]')!.append(button);
    for (const end of ["pointerup", "pointercancel"]) {
      document.querySelector<HTMLInputElement>('[data-testid="field"]')!.focus();
      expect(hidden()).toBe(true);
      // The press takes the focus out of the field, and is held for a while.
      pointer("pointerdown");
      button.focus();
      vi.advanceTimersByTime(600);
      expect(hidden()).toBe(true);
      // Another finger comes and goes.
      pointer("pointerdown", false);
      pointer("pointerup", false);
      vi.advanceTimersByTime(600);
      expect(hidden()).toBe(true);
      pointer(end);
      expect(hidden()).toBe(true);
      vi.advanceTimersByTime(100);
      expect(hidden()).toBe(false);
    }
    vi.useRealTimers();
  });

  it("navigation=sidebar with bottomItems on a phone renders no bottom bar and no More", async () => {
    render(Host, { props: { items: ITEMS, url: at("/"), navigation: "sidebar", bottomItems: ["home", "jobs", "schedule"] } });
    await tick();
    expect(shell().dataset.navigation).toBe("rail");
    expect(shell().hasAttribute("data-bottom")).toBe(false);
    expect(document.querySelector('[data-slot="app-shell-bottom-bar"]')).toBeNull();
    expect(document.querySelector('[data-cell="more"]')).toBeNull();
    expect(css("--au-app-shell-inset-bottom")).toBe("0px");
  });

  it("names the drawer dialog apart from the navigation inside it, and More controls the panel", async () => {
    render(Host, { props: { items: ITEMS, url: at("/"), bottomItems: ["home", "jobs", "schedule"] } });
    await tick();
    const more = document.querySelector<HTMLButtonElement>('[data-cell="more"]')!;
    const panel = document.querySelector<HTMLElement>('[data-slot="app-shell-nav-panel"]')!;
    expect(more.getAttribute("aria-controls")).toBe(panel.id);
    more.click();
    flushSync();
    expect(panel.getAttribute("aria-label")).toBe("Navigation menu");
    expect(panel.querySelector("nav")!.getAttribute("aria-label")).toBe("Main");
  });

  it("hands the slot state to the banner, the notice and the bar's action", async () => {
    render(Host, { props: { items: ITEMS, url: at("/"), bottomItems: ["home", "jobs", "schedule"] } });
    await tick();
    for (const id of ["banner", "notice"])
      expect(document.querySelector(`[data-testid="${id}"]`)!.getAttribute("data-layout")).toBe("topbar");
    expect(document.querySelector('[data-testid="action"]')!.getAttribute("data-layout")).toBe("drawer");
  });

  it("keeps the latest shell's insets when an earlier one is destroyed", () => {
    const root = document.documentElement;
    const a = claimInsets(root);
    const b = claimInsets(root);
    a.publish({ top: 10, bottom: 0, start: 0 });
    b.publish({ top: 20, bottom: 5, start: 7 });
    expect(css("--au-app-shell-inset-top")).toBe("20px");
    a.release();
    expect(css("--au-app-shell-inset-top")).toBe("20px");
    expect(css("--au-app-shell-inset-start")).toBe("7px");
    const c = claimInsets(root);
    c.publish({ top: 30, bottom: 0, start: 0 });
    b.release();
    expect(css("--au-app-shell-inset-top")).toBe("30px");
    c.release();
    expect(css("--au-app-shell-inset-top")).toBe("");
  });

  it("a writer that leaves hands the properties back to the one below it", () => {
    const root = document.documentElement;
    const a = claimInsets(root);
    const b = claimInsets(root);
    a.publish({ top: 10, bottom: 1, start: 2 });
    b.publish({ top: 20, bottom: 5, start: 7 });
    b.release();
    expect(css("--au-app-shell-inset-top")).toBe("10px");
    a.release();
    expect(css("--au-app-shell-inset-top")).toBe("");
  });

  it("recomputes whether a field in main holds the keyboard", () => {
    const main = document.createElement("main");
    const field = document.createElement("input");
    const outside = document.createElement("input");
    main.append(field);
    document.body.append(main, outside);
    expect(keyboardHeld(field, main)).toBe(true);
    expect(keyboardHeld(outside, main)).toBe(false);
    field.remove();
    expect(keyboardHeld(document.body, main)).toBe(false);
    expect(keyboardHeld(null, main)).toBe(false);
    main.remove();
    outside.remove();
  });

  it("clears the hidden bar when the focused field is removed without a focusout", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("coarse"), media: q, addEventListener() {}, removeEventListener() {} }));
    render(Host, { props: { items: ITEMS, url: at("/"), bottomItems: ["home", "jobs", "schedule"] } });
    await tick();
    const bar = document.querySelector<HTMLElement>('[data-slot="app-shell-bottom-bar"]')!;
    const field = document.querySelector<HTMLInputElement>('[data-testid="field"]')!;
    field.focus();
    flushSync();
    expect(bar.hasAttribute("data-hidden")).toBe(true);
    field.remove();
    document.dispatchEvent(new FocusEvent("focusin"));
    flushSync();
    expect(bar.hasAttribute("data-hidden")).toBe(false);
  });

  const BAR = { items: ITEMS, bottomItems: ["home", "jobs", "schedule"] };
  const panelOf = () => document.querySelector<HTMLElement>('[data-slot="app-shell-nav-panel"]')!;
  const slot = (name: string) => document.querySelector<HTMLElement>(`[data-slot="${name}"]`)!;
  const remeasure = () => {
    observers.forEach((fn) => fn());
    flushSync();
  };

  it("focuses the current link when the drawer opens, and Close when no item is current", async () => {
    const { rerender } = render(Host, { props: { ...BAR, url: at("/schedule") } });
    await tick();
    document.querySelector<HTMLButtonElement>('[data-cell="more"]')!.click();
    flushSync();
    expect(trap.initial!()?.getAttribute("href")).toBe("/schedule");
    await rerender({ url: at("/nowhere") });
    expect(trap.initial!()).toBe(slot("app-shell-close-button"));
  });

  it("the skip link to the navigation lands on the current link, not on the panel", async () => {
    shellWidth = 1280;
    render(Host, { props: { items: ITEMS, url: at("/schedule") } });
    await tick();
    document.querySelector<HTMLElement>('[data-slot="app-shell-skip-link"][data-target="nav"]')!.click();
    expect(document.activeElement?.getAttribute("href")).toBe("/schedule");
  });

  it("the system's Back is the page's own, and closes the open drawer with navCloseOnBack", async () => {
    const live: Array<{ onclose: (() => void) | null; destroy(): void }> = [];
    vi.stubGlobal(
      "CloseWatcher",
      class {
        onclose: (() => void) | null = null;
        constructor() {
          live.push(this);
        }
        destroy() {
          live.splice(live.indexOf(this), 1);
        }
      },
    );
    const { unmount } = render(Host, { props: { items: ITEMS, url: at("/"), navCloseOnBack: true } });
    await tick();
    expect(live).toHaveLength(0);
    document.querySelector<HTMLButtonElement>('[data-slot="app-shell-menu-button"]')!.click();
    flushSync();
    expect(live).toHaveLength(1);
    live[0]!.onclose?.();
    flushSync();
    expect(shell().dataset.drawer).toBe("closed");
    unmount();
    live.length = 0;
    render(Host, { props: { items: ITEMS, url: at("/"), navOpen: true } });
    await tick();
    expect(shell().dataset.drawer).toBe("open");
    expect(live).toHaveLength(0);
    vi.unstubAllGlobals();
  });

  describe("navHistoryEntry", () => {
    /** A router whose entries sit in browser history; `land()` is the browser's Back arriving. */
    function historyRouterStandIn() {
      const router = memoryRouter("https://app.example.test/");
      const stack: Record<string, unknown>[] = [{}];
      let index = 0;
      const push = router.pushState;
      router.pushState = (href, state) => {
        push(href, state);
        stack.splice(++index, Infinity, state);
      };
      router.historyIndex = () => index;
      router.hasShallowEntry = () => Object.keys(router.state).length > 0;
      const land = () => {
        index--;
        router.replaceState("", stack[index]!);
        flushSync();
        window.dispatchEvent(new PopStateEvent("popstate"));
      };
      return { router, land, index: () => index };
    }
    const menu = () => document.querySelector<HTMLButtonElement>('[data-slot="app-shell-menu-button"]')!;
    const open = () => {
      menu().click();
      flushSync();
    };
    let back: ReturnType<typeof vi.spyOn>;
    beforeEach(() => {
      back = vi.spyOn(history, "back").mockImplementation(() => {});
    });
    afterEach(() => back.mockRestore());

    it("the open drawer has an entry, and Back closes it and reports it once", async () => {
      const { router, land } = historyRouterStandIn();
      const onNavOpenChange = vi.fn();
      render(Host, { props: { items: ITEMS, url: at("/"), router, navHistoryEntry: "menu", onNavOpenChange } });
      await tick();
      expect(router.state).toEqual({});
      open();
      expect(router.state).toEqual({ menu: true });
      land();
      expect(shell().dataset.drawer).toBe("closed");
      expect(back).not.toHaveBeenCalled();
      expect(onNavOpenChange.mock.calls).toEqual([[true], [false]]);
    });

    it("Escape goes back over the entry once", async () => {
      const { router } = historyRouterStandIn();
      render(Host, { props: { items: ITEMS, url: at("/"), router, navHistoryEntry: "menu" } });
      await tick();
      open();
      panelOf().dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
      flushSync();
      expect(shell().dataset.drawer).toBe("closed");
      expect(back).toHaveBeenCalledTimes(1);
    });

    it("a link gives the entry back first and is followed after that, its own listeners run once", async () => {
      const { router, land, index } = historyRouterStandIn();
      render(Host, { props: { items: ITEMS, url: at("/"), router, navHistoryEntry: "menu" } });
      await tick();
      open();
      const link = panelOf().querySelector<HTMLAnchorElement>('a[href="/schedule"]')!;
      const own = vi.fn();
      link.addEventListener("click", own);
      const between = vi.fn();
      link.parentElement!.addEventListener("click", between);
      link.parentElement!.setAttribute("data-sveltekit-reload", "");
      const around = vi.fn();
      document.addEventListener("click", around);
      /** What a host's client router sees: the presses nothing has stopped. */
      const followed: { href: string; at: number; reload: boolean }[] = [];
      const host = (e: Event) => {
        if (e.defaultPrevented) return;
        e.preventDefault();
        const to = e.target as HTMLAnchorElement;
        followed.push({ href: to.pathname, at: index(), reload: to.closest("[data-sveltekit-reload]") !== null });
      };
      window.addEventListener("click", host);
      const links = panelOf().querySelectorAll("a").length;
      link.click();
      flushSync();
      expect(shell().dataset.drawer).toBe("closed");
      expect(back).toHaveBeenCalledTimes(1);
      expect(followed).toEqual([]);
      land();
      await vi.waitFor(() => expect(followed).toEqual([{ href: "/schedule", at: 0, reload: true }]));
      window.removeEventListener("click", host);
      expect(own).toHaveBeenCalledTimes(1);
      expect(between).toHaveBeenCalledTimes(1);
      // An app's listener around the shell counts one press, not two.
      expect(around).toHaveBeenCalledTimes(1);
      document.removeEventListener("click", around);
      expect(panelOf().querySelectorAll("a")).toHaveLength(links);
    });

    it("a link that left the page with the drawer is followed from the panel", async () => {
      const { router, land } = historyRouterStandIn();
      render(Host, { props: { items: ITEMS, url: at("/"), router, navHistoryEntry: "menu" } });
      await tick();
      open();
      const box = document.createElement("div");
      box.innerHTML = '<a href="/schedule">Own link</a>';
      panelOf().append(box);
      const link = box.querySelector("a")!;
      const followed: boolean[] = [];
      const host = (e: Event) => {
        if (e.defaultPrevented) return;
        e.preventDefault();
        followed.push((e.target as Element).isConnected);
      };
      window.addEventListener("click", host);
      link.click();
      flushSync();
      box.remove();
      land();
      await vi.waitFor(() => expect(followed).toEqual([true]));
      window.removeEventListener("click", host);
    });

    it("Forward onto the entry leaves the drawer closed", async () => {
      const { router, land } = historyRouterStandIn();
      render(Host, { props: { items: ITEMS, url: at("/"), router, navHistoryEntry: "menu" } });
      await tick();
      open();
      land();
      router.pushState("", { menu: true });
      flushSync();
      expect(shell().dataset.drawer).toBe("closed");
      expect(back).not.toHaveBeenCalled();
    });
  });

  it("tells the app once which groups the person opened, and hands it the main element", async () => {
    shellWidth = 1280;
    const onOpenGroupsChange = vi.fn();
    const onMain = vi.fn();
    render(Host, { props: { items: ITEMS, url: at("/"), onOpenGroupsChange, mainId: "content", onMain } });
    await tick();
    expect((onMain.mock.lastCall![0] as HTMLElement).id).toBe("content");
    expect(document.querySelector('[data-slot="app-shell-skip-link"]:not([data-target="nav"])')!.getAttribute("href")).toBe("#content");
    const toggle = panelOf().querySelector<HTMLButtonElement>('button[aria-expanded="false"]')!;
    toggle.click();
    flushSync();
    expect(onOpenGroupsChange).toHaveBeenCalledTimes(1);
    expect(onOpenGroupsChange.mock.calls[0]![0]).toHaveLength(1);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
  });

  it("keeps the drawer for a link opened elsewhere and for a press something inside has used", async () => {
    render(Host, { props: { items: ITEMS, url: at("/"), navOpen: true } });
    await tick();
    const link = panelOf().querySelector<HTMLAnchorElement>('a[href="/schedule"]')!;
    const stay = (e: Event) => e.preventDefault();
    document.addEventListener("click", stay);
    link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, metaKey: true }));
    flushSync();
    expect(shell().dataset.drawer).toBe("open");
    link.setAttribute("target", "_blank");
    link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    flushSync();
    expect(shell().dataset.drawer).toBe("open");
    link.setAttribute("target", "_self");
    const used = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    used.preventDefault();
    panelOf().dispatchEvent(used);
    flushSync();
    expect(shell().dataset.drawer).toBe("open");
    link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    flushSync();
    expect(shell().dataset.drawer).toBe("closed");
    document.removeEventListener("click", stay);
  });

  it("a closed drawer is inert while it leaves; More opens it from the inline end, the menu button from the start", async () => {
    const { rerender } = render(Host, { props: { ...BAR, url: at("/") } });
    await tick();
    expect(panelOf().hasAttribute("inert")).toBe(true);
    expect(shell().dataset.drawerSide).toBe("end");
    await rerender({ bottomItems: undefined });
    expect(shell().dataset.drawerSide).toBe("start");
    const menu = slot("app-shell-menu-button");
    expect(menu.getAttribute("aria-haspopup")).toBe("dialog");
    menu.click();
    flushSync();
    expect(panelOf().hasAttribute("inert")).toBe(false);
  });

  it("names the toggle once and lets aria-expanded say the state", async () => {
    shellWidth = 1280;
    render(Host, { props: { items: ITEMS, url: at("/") } });
    await tick();
    const toggle = slot("app-shell-collapse-toggle");
    expect([toggle.getAttribute("aria-label"), toggle.getAttribute("aria-expanded")]).toEqual(["Sidebar", "true"]);
    toggle.click();
    flushSync();
    expect([toggle.getAttribute("aria-label"), toggle.getAttribute("aria-expanded")]).toEqual(["Sidebar", "false"]);
  });

  it("names the home link by the context's brand", async () => {
    render(Host, { props: { items: ITEMS, url: at("/"), brandName: "Northside Repairs" } });
    await tick();
    expect(slot("app-shell-home").getAttribute("aria-label")).toBe("Northside Repairs, home");
  });

  it("marks main busy and shows the line together, after the delay", async () => {
    vi.useFakeTimers();
    render(Host, { props: { items: ITEMS, url: at("/"), pending: true } });
    await tick();
    const main = slot("app-shell-main");
    expect(main.hasAttribute("aria-busy")).toBe(false);
    vi.advanceTimersByTime(300);
    flushSync();
    expect(main.getAttribute("aria-busy")).toBe("true");
    expect(document.querySelector('[role="progressbar"]')).not.toBeNull();
    vi.useRealTimers();
  });

  it("only a banner that shows takes the safe area over from the bars", async () => {
    render(Host, { props: { items: ITEMS, url: at("/") } });
    await tick();
    expect(shell().hasAttribute("data-banner")).toBe(false);
    bannerHeight = 36;
    remeasure();
    expect(shell().hasAttribute("data-banner")).toBe(true);
  });

  it("the bars step back in a window too low for them, and return", async () => {
    render(Host, { props: { ...BAR, url: at("/") } });
    await tick();
    expect(shell().hasAttribute("data-short")).toBe(false);
    vi.stubGlobal("innerHeight", 180);
    window.dispatchEvent(new Event("resize"));
    flushSync();
    expect(shell().hasAttribute("data-short")).toBe(true);
    // The top bar scrolls with the page now: nothing of it is an inset.
    expect(css("--au-app-shell-inset-top")).toBe("0px");
    vi.stubGlobal("innerHeight", 800);
    window.dispatchEvent(new Event("resize"));
    flushSync();
    expect(shell().hasAttribute("data-short")).toBe(false);
    expect(css("--au-app-shell-inset-top")).toBe("56px");
  });

  it("the bars return to full size when the banner that crowded them leaves", async () => {
    vi.stubGlobal("innerHeight", 320);
    bannerHeight = 60;
    render(Host, { props: { ...BAR, url: at("/") } });
    await tick();
    expect(shell().hasAttribute("data-short")).toBe(true);
    bannerHeight = 0;
    remeasure();
    await vi.waitFor(() => expect(shell().hasAttribute("data-short")).toBe(false));
  });

  it("only a drawer that was open leaves: a docked panel that gives way to a phone's width does not", async () => {
    shellWidth = 1280;
    render(Host, { props: { ...BAR, url: at("/") } });
    await tick();
    shellWidth = 390;
    remeasure();
    expect(shell().dataset.navigation).toBe("bottom");
    expect(shell().hasAttribute("data-drawer-leaving")).toBe(false);
    document.querySelector<HTMLButtonElement>('[data-cell="more"]')!.click();
    flushSync();
    expect(shell().dataset.drawer).toBe("open");
    slot("app-shell-scrim").click();
    flushSync();
    expect(shell().dataset.drawer).toBe("closed");
    expect(shell().hasAttribute("data-drawer-leaving")).toBe(true);
    await vi.waitFor(() => expect(shell().hasAttribute("data-drawer-leaving")).toBe(false), { timeout: 2000 });
  });

  it("an open keyboard stays open while the browser pans the page under it", () => {
    vi.stubGlobal("innerHeight", 768);
    const vv = (height: number, offsetTop: number, scale = 1) => ({ height, offsetTop, scale }) as VisualViewport;
    expect(keyboardOpen(vv(430, 0))).toBe(true);
    expect(keyboardOpen(vv(430, 320))).toBe(true);
    expect(keyboardOpen(vv(700, 0))).toBe(false);
    expect(keyboardOpen(vv(430, 0, 2))).toBeNull();
  });

  it.each(["document", "main"] as const)("tells a selection dock where its chrome ends (scroll=%s)", async (scroll) => {
    actionTop = -20;
    render(Host, { props: { ...BAR, url: at("/"), scroll } });
    await tick();
    const own = (name: string) => shell().style.getPropertyValue(name);
    expect(own("--selection-dock-bottom")).toBe("84px");
    expect(own("--au-selection-bar-dock-inset-start")).toBe("0px");
    shellWidth = 1280;
    remeasure();
    expect(own("--selection-dock-bottom")).toBe("0px");
    expect(own("--au-selection-bar-dock-inset-start")).toBe("96px");
  });

  it("a foot without content is not rendered in the drawer, and marks a lone toggle when docked", async () => {
    render(Host, { props: { items: ITEMS, url: at("/"), withFoot: false } });
    await tick();
    expect(slot("app-shell-nav-foot")).toBeNull();
    shellWidth = 1280;
    remeasure();
    expect(slot("app-shell-nav-foot").hasAttribute("data-toggle-only")).toBe(true);
  });

  it("sidebarFrom moves the sidebar's start, as a preset or a length", async () => {
    shellWidth = 1050;
    const { rerender } = render(Host, { props: { items: ITEMS, url: at("/"), sidebarFrom: "lg" } });
    await tick();
    expect(shell().dataset.navigation).toBe("sidebar");
    await rerender({ sidebarFrom: "xl" });
    expect(shell().dataset.navigation).toBe("rail");
    expect(shell().hasAttribute("data-sidebar-fits")).toBe(false);
    await rerender({ sidebarFrom: "1000px" });
    expect(shell().dataset.navigation).toBe("sidebar");
    expect(shell().hasAttribute("data-sidebar-fits")).toBe(true);
  });

  it("railFrom moves the whole phone form, as a preset or a length", async () => {
    const icon = () => slot("app-shell-command").hasAttribute("data-icon-only");
    shellWidth = 700;
    const props = { items: ITEMS, url: at("/"), bottomItems: ["home", "jobs", "schedule"] };
    const { rerender } = render(Host, { props: { ...props, railFrom: "md" } });
    await tick();
    expect(shell().dataset.navigation).toBe("bottom");
    expect(icon()).toBe(true);
    expect(css("--au-app-shell-inset-bottom")).toBe("64px");
    await rerender({ navigation: "sidebar" });
    expect(shell().dataset.railLabels).toBe("never");
    await rerender({ navigation: "auto" });
    shellWidth = 768;
    remeasure();
    await tick();
    expect(shell().dataset.navigation).toBe("rail");
    expect(icon()).toBe(false);
  });

  it("a length for railFrom wears the name of the preset whose rules hold, in both directions", async () => {
    shellWidth = 680;
    render(Host, { props: { items: ITEMS, url: at("/"), bottomItems: ["home", "jobs", "schedule"], railFrom: "44rem" } });
    await tick();
    for (const width of [680, 703, 704, 720, 680]) {
      shellWidth = width;
      remeasure();
      await tick();
      expect([shell().dataset.navigation, shell().dataset.railFrom]).toEqual(width < 704 ? ["bottom", "md"] : ["rail", "sm"]);
    }
  });

  it("railFrom above sidebarFrom has no rail in between", async () => {
    shellWidth = 740;
    render(Host, { props: { items: ITEMS, url: at("/"), bottomItems: ["home", "jobs", "schedule"], railFrom: "md", sidebarFrom: "44rem" } });
    await tick();
    expect(shell().dataset.navigation).toBe("bottom");
    expect(shell().hasAttribute("data-sidebar-fits")).toBe(false);
    shellWidth = 768;
    remeasure();
    await tick();
    expect(shell().dataset.navigation).toBe("sidebar");
    expect(shell().hasAttribute("data-sidebar-fits")).toBe(true);
  });

  it("railFrom warns about a value it does not take, and takes the nearer preset", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    shellWidth = 640;
    for (const railFrom of ["30rem", "50%", "lg"]) {
      warn.mockClear();
      const { unmount } = render(Host, { props: { items: ITEMS, url: at("/"), railFrom } });
      await tick();
      expect(warn).toHaveBeenCalledWith(expect.stringContaining(`railFrom="${railFrom}"`));
      expect(shell().dataset.railFrom).toBe("sm");
      expect(shell().dataset.navigation).toBe("rail");
      unmount();
    }
    warn.mockClear();
    shellWidth = 767;
    render(Host, { props: { items: ITEMS, url: at("/"), railFrom: "60rem" } });
    await tick();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("ends at 48rem, because"));
    expect(shell().dataset.railFrom).toBe("md");
    expect(shell().dataset.navigation).toBe("drawer");
    shellWidth = 768;
    remeasure();
    await tick();
    expect(shell().dataset.navigation).toBe("rail");
    warn.mockClear();
    cleanup();
    for (const railFrom of ["sm", "md", "40rem", "44rem", "48rem", "744px"]) render(Host, { props: { items: ITEMS, url: at("/"), railFrom } });
    await tick();
    expect(warn).not.toHaveBeenCalledWith(expect.stringContaining("railFrom"));
  });

  it("the search is a field from 40rem, or from where commandFieldFrom says", async () => {
    const icon = () => slot("app-shell-command").hasAttribute("data-icon-only");
    shellWidth = 639;
    const props = { items: ITEMS, url: at("/") };
    const { rerender } = render(Host, { props });
    await tick();
    expect(icon()).toBe(true);
    shellWidth = 640;
    remeasure();
    await tick();
    expect(icon()).toBe(false);
    await rerender({ commandFieldFrom: "wide" });
    expect(icon()).toBe(true);
    await rerender({ commandFieldFrom: "600px" });
    expect(icon()).toBe(false);
    // Beside a docked sidebar the bar is a phone's until 52rem.
    await rerender({ commandFieldFrom: "tablet", navigation: "sidebar" });
    expect(icon()).toBe(true);
    await rerender({ sidebarCollapsed: true });
    expect(icon()).toBe(false);
    await rerender({ sidebarCollapsed: false });
    shellWidth = 832;
    remeasure();
    await tick();
    expect(icon()).toBe(false);
  });

  it("navigation=sidebar on a phone draws a rail without labels", async () => {
    const { rerender } = render(Host, { props: { items: ITEMS, url: at("/"), navigation: "sidebar" } });
    await tick();
    expect(shell().dataset.railLabels).toBe("never");
    shellWidth = 900;
    remeasure();
    await rerender({});
    expect(shell().dataset.railLabels).toBe("always");
  });

  it("scroll=main starts a new page at its top and returns to the old place on back", async () => {
    history.replaceState(null, "", "/one");
    const { rerender } = render(Host, { props: { items: ITEMS, url: at("/one"), scroll: "main" } });
    await tick();
    const main = slot("app-shell-main");
    main.scrollTop = 1800;
    main.dispatchEvent(new Event("scroll"));
    history.pushState(null, "", "/two");
    await rerender({ url: at("/two") });
    expect(main.scrollTop).toBe(0);
    main.scrollTop = 40;
    main.dispatchEvent(new Event("scroll"));
    // A query of the same page (a filter) leaves the place alone.
    history.pushState(null, "", "/two?open");
    await rerender({ url: at("/two?open") });
    expect(main.scrollTop).toBe(40);
    history.replaceState(null, "", "/one");
    window.dispatchEvent(new PopStateEvent("popstate"));
    await rerender({ url: at("/one") });
    expect(main.scrollTop).toBe(1800);
  });

  it("a press on the bar's title goes before the place Back returns to", async () => {
    history.replaceState(null, "", "/one");
    const { rerender } = render(Host, { props: { items: ITEMS, url: at("/one"), scroll: "main" } });
    await tick();
    const main = slot("app-shell-main");
    let top = 0;
    let end = 2000;
    Object.defineProperty(main, "scrollTop", { get: () => top, set: (v: number) => (top = Math.min(v, end)) });
    main.scrollTo = ((to: ScrollToOptions) => (main.scrollTop = to.top!)) as typeof main.scrollTo;
    main.scrollTop = 1800;
    main.dispatchEvent(new Event("scroll"));
    history.pushState(null, "", "/two");
    await rerender({ url: at("/two") });
    // Back, and the list is short at first: main is held at its place.
    end = 300;
    history.replaceState(null, "", "/one");
    window.dispatchEvent(new PopStateEvent("popstate"));
    await rerender({ url: at("/one") });
    expect(main.scrollTop).toBe(300);
    slot("app-shell-title").click();
    expect(main.scrollTop).toBe(0);
    end = 2000;
    main.append(document.createElement("p"));
    await new Promise((done) => setTimeout(done));
    expect(main.scrollTop).toBe(0);
  });

  it("samePage joins a list and the route of a form over it: main keeps its place there and back", async () => {
    history.replaceState(null, "", "/orders");
    const under = (url: URL) => url.pathname.replace(/\/new$/, "");
    const samePage = vi.fn((from: URL, to: URL) => under(from) === under(to));
    const { rerender } = render(Host, { props: { items: ITEMS, url: at("/orders"), scroll: "main", samePage } });
    await tick();
    const main = slot("app-shell-main");
    const go = async (path: string) => {
      history.pushState(null, "", path);
      await rerender({ url: at(path) });
    };
    main.scrollTop = 1800;
    main.dispatchEvent(new Event("scroll"));
    await go("/orders/new");
    expect(main.scrollTop).toBe(1800);
    expect(samePage.mock.lastCall!.map((url) => url.pathname)).toEqual(["/orders", "/orders/new"]);
    // Saved: the app leads back by a new entry.
    await go("/orders");
    expect(main.scrollTop).toBe(1800);
    // A record is a page of its own.
    await go("/orders/1042");
    expect(main.scrollTop).toBe(0);
    history.replaceState(null, "", "/orders");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });

  it("samePage: Back from the form's route finds the place of the list", async () => {
    history.replaceState(null, "", "/orders");
    const { rerender } = render(Host, { props: { items: ITEMS, url: at("/orders"), scroll: "main", samePage: () => true } });
    await tick();
    const main = slot("app-shell-main");
    main.scrollTop = 1800;
    main.dispatchEvent(new Event("scroll"));
    history.pushState(null, "", "/orders/new");
    await rerender({ url: at("/orders/new") });
    main.scrollTop = 300;
    main.dispatchEvent(new Event("scroll"));
    history.replaceState(null, "", "/orders");
    window.dispatchEvent(new PopStateEvent("popstate"));
    await rerender({ url: at("/orders") });
    expect(main.scrollTop).toBe(1800);
  });

  it("scroll=main keeps a way back alive until the page's late content reaches its place", async () => {
    history.replaceState(null, "", "/one");
    const { rerender } = render(Host, { props: { items: ITEMS, url: at("/one"), scroll: "main" } });
    await tick();
    const main = slot("app-shell-main");
    let end = 5000;
    let top = 0;
    Object.defineProperty(main, "scrollTop", { configurable: true, get: () => top, set: (v: number) => (top = Math.min(v, end)) });
    const scrollTo = (v: number) => {
      main.scrollTop = v;
      main.dispatchEvent(new Event("scroll"));
    };
    scrollTo(1800);
    history.pushState(null, "", "/two");
    await rerender({ url: at("/two") });
    end = 200;
    history.replaceState(null, "", "/one");
    window.dispatchEvent(new PopStateEvent("popstate"));
    await rerender({ url: at("/one") });
    // The browser reports the short page's end: that is not where the person left.
    main.dispatchEvent(new Event("scroll"));
    expect(main.scrollTop).toBe(200);
    end = 5000;
    observers.forEach((fn) => fn());
    expect(main.scrollTop).toBe(1800);
  });

  it("the bars and the panel's head carry data-scrolled while content runs beneath", async () => {
    render(Host, { props: { items: ITEMS, url: at("/"), scroll: "main" } });
    await tick();
    const main = slot("app-shell-main");
    const top = slot("app-shell-topbar");
    expect(top.hasAttribute("data-scrolled")).toBe(false);
    main.scrollTop = 30;
    main.dispatchEvent(new Event("scroll"));
    flushSync();
    expect(top.hasAttribute("data-scrolled")).toBe(true);
    const nav = panelOf().querySelector<HTMLElement>('[data-slot="side-nav"]')!;
    Object.defineProperties(nav, { scrollHeight: { value: 900 }, clientHeight: { value: 300 } });
    nav.scrollTop = 30;
    nav.dispatchEvent(new Event("scroll"));
    flushSync();
    expect(slot("app-shell-nav-head").hasAttribute("data-scrolled")).toBe(true);
    expect(slot("app-shell-nav-foot").hasAttribute("data-scrolled")).toBe(true);
  });

  it("the bar returns when the keyboard closes while the field keeps focus, and a select never hides it", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("coarse"), media: q, addEventListener() {}, removeEventListener() {} }));
    const vv = Object.assign(new EventTarget(), { height: 768, offsetTop: 0, scale: 1 });
    vi.stubGlobal("visualViewport", vv);
    vi.stubGlobal("innerHeight", 768);
    render(Host, { props: { ...BAR, url: at("/") } });
    await tick();
    const bar = slot("app-shell-bottom-bar");
    document.querySelector<HTMLInputElement>('[data-testid="field"]')!.focus();
    const keyboard = (height: number) => {
      vv.height = height;
      vv.dispatchEvent(new Event("resize"));
      flushSync();
    };
    keyboard(400);
    expect(bar.hasAttribute("data-hidden")).toBe(true);
    keyboard(768);
    expect(bar.hasAttribute("data-hidden")).toBe(false);
    keyboard(400);
    expect(bar.hasAttribute("data-hidden")).toBe(true);
    // During a press the bar stands still; what the keyboard did meanwhile counts once it ends.
    document.dispatchEvent(new Event("pointerdown"));
    keyboard(768);
    expect(bar.hasAttribute("data-hidden")).toBe(true);
    document.dispatchEvent(new Event("pointerup"));
    await vi.waitFor(() => {
      flushSync();
      expect(bar.hasAttribute("data-hidden")).toBe(false);
    });
    document.dispatchEvent(new Event("pointerdown"));
    keyboard(400);
    document.dispatchEvent(new Event("pointerup"));
    await vi.waitFor(() => {
      flushSync();
      expect(bar.hasAttribute("data-hidden")).toBe(true);
    });
    expect(editable(document.createElement("select"))).toBe(false);
  });
});
