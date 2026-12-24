import "./preview.css";
import { withThemeByClassName } from "@storybook/addon-themes";
import { addons } from "storybook/preview-api";
import { action } from "storybook/actions";
import { GLOBALS_UPDATED, SET_GLOBALS } from "storybook/internal/core-events";
import type { Preview } from "@storybook/svelte-vite";
import type { Component } from "svelte";
import { docsTheme } from "./theme";
import {
  isAtlasAddress,
  isHandbookAddress,
} from "../src/lib/kit/handbuch/links";
import { setAuroraFallback } from "@aurora/svelte/context";
import { sampleIllustration } from "../src/lib/kit/empty-state/sample-illustration";
import RouterProvider from "./RouterProvider.svelte";
import {
  beginStory,
  storybookRouter,
  type RouterParameters,
} from "../src/lib/kit/fixtures/router.svelte";

// Aurora components read the URL and navigate through the AuroraContext
// router (app#648), not through `$app/*`. A story has no app root to provide
// one, so the preview makes the Handbuch's story router the fallback: each
// story starts at `parameters.auroraRouter.page`, and its navigation calls
// the story's functions or log an action, as the SvelteKit framework's
// mocks did before the Handbuch left SvelteKit (app#663). The sample data is
// in euros, so the stories name the currency (Aurora names none by
// default); the chrome stays English. A first-use EmptyState draws the
// docs' neutral sample illustration, as an app's root would set its own.
setAuroraFallback({
  router: storybookRouter,
  currency: "EUR",
  emptyIllustration: sampleIllustration,
});

/** Speaks.svelte, loaded by the preview's loader once a story speaks German. */
let speaks: Component<{ lang?: "de" | "en" }> | undefined;

const routerParameters = (parameters: Record<string, unknown>) =>
  parameters["auroraRouter"] as RouterParameters | undefined;

// The app never ships a bare :root palette: every token lives under
// [data-theme="aurora"] (packages/tokens/src/lib/aurora.css:31) and hooks.server.ts
// stamps the attribute onto <html>. The preview iframe has no hooks, so stamp
// it here once; the .dark class on the same element is what the toolbar
// toggles ([data-theme="aurora"].dark, aurora.css:868).
document.documentElement.setAttribute("data-theme", "aurora");

/**
 * A docs page with no story on it (Workshop/Contributing, Foundations/Data
 * visualization) never runs the theme decorator, so it stayed Light under the
 * Dark toolbar (measured by docs-axe). The preview hears the same
 * globals the decorator reads; apply the class here too. The decorator still
 * owns it wherever a story renders; both write the same value.
 */
function applyThemeGlobal(payload: unknown) {
  const theme = (payload as { globals?: Record<string, unknown> })?.globals?.[
    "theme"
  ];
  if (typeof theme !== "string" || theme.length === 0) return;
  document.documentElement.classList.toggle("dark", theme === "Dark");
}
// The iframe URL carries the first value (`globals=theme:Dark`), before any
// event arrives.
const urlTheme = /(?:^|;)theme:([^;]+)/.exec(
  new URLSearchParams(window.location.search).get("globals") ?? "",
)?.[1];
if (urlTheme) applyThemeGlobal({ globals: { theme: urlTheme } });
try {
  const previewChannel = addons.getChannel();
  previewChannel.on(SET_GLOBALS, applyThemeGlobal);
  previewChannel.on(GLOBALS_UPDATED, applyThemeGlobal);
} catch {
  // No channel (a unit test importing this file): the URL value stands.
}

/**
 * Scroll regions for what Storybook renders itself (390).
 *
 * Markdown tables, the API table and fenced code are React, outside any Svelte
 * block, so they cannot sit in a ScrollRegion. preview.css lets them scroll
 * inside themselves; this makes each one a keyboard stop with a name, but only
 * WHILE it overflows (axe scrollable-region-focusable). A table that fits is
 * not a tab stop: a keyboard user would land on it and nothing would move.
 * Attributes only: moving or wrapping a React-owned node would break React's
 * next reconcile.
 *
 * A table keeps its table role (a region role would erase the rows and
 * columns a screen reader navigates); the code block's <pre> becomes a named
 * region while it scrolls.
 *
 * `data-kit-more` marks a region that still has content to its right;
 * preview.css fades that edge so the cut reads as "scrolls", not as clipped.
 */
function syncScrollRegion(el: HTMLElement, label: string, asRegion: boolean) {
  // A code block's <pre> may be what overflows while its parent scrolls, or
  // scroll itself; either way the pre is the stop.
  const box = asRegion && el.parentElement ? el.parentElement : el;
  const wide =
    el.scrollWidth > el.clientWidth || box.scrollWidth > box.clientWidth;
  const overflows =
    wide ||
    el.scrollHeight > el.clientHeight ||
    box.scrollHeight > box.clientHeight;
  if (overflows) {
    el.tabIndex = 0;
    if (asRegion) el.setAttribute("role", "region");
    if (!el.hasAttribute("aria-label")) el.setAttribute("aria-label", label);
  } else {
    el.removeAttribute("tabindex");
    if (asRegion) {
      el.removeAttribute("role");
      el.removeAttribute("aria-label");
    }
  }
  el.toggleAttribute(
    "data-kit-more",
    wide && el.scrollLeft + el.clientWidth < el.scrollWidth - 1,
  );
}

const sizeWatch =
  typeof ResizeObserver !== "undefined"
    ? new ResizeObserver((entries) => {
        for (const entry of entries) {
          const el = entry.target as HTMLElement;
          syncScrollRegion(
            el,
            el.dataset["kitScrollLabel"] ?? "Table",
            el.tagName === "PRE",
          );
        }
      })
    : null;

function watchScrollRegion(el: HTMLElement, label: string) {
  el.setAttribute("data-kit-scroll", "");
  el.dataset["kitScrollLabel"] = label;
  el.addEventListener(
    "scroll",
    () => syncScrollRegion(el, label, el.tagName === "PRE"),
    { passive: true },
  );
  syncScrollRegion(el, label, el.tagName === "PRE");
  sizeWatch?.observe(el);
}

function markScrollRegions(root: ParentNode) {
  for (const table of root.querySelectorAll<HTMLTableElement>(
    ".sbdocs-content > table:not([data-kit-scroll]), .sbdocs .docblock-argstable:not([data-kit-scroll])",
  )) {
    const head = table.querySelector("th")?.textContent?.trim();
    watchScrollRegion(
      table,
      table.classList.contains("docblock-argstable")
        ? "Props"
        : head
          ? `Table: ${head}`
          : "Table",
    );
  }
  for (const pre of root.querySelectorAll<HTMLElement>(
    ".sbdocs .docblock-source pre:not([data-kit-scroll])",
  )) {
    watchScrollRegion(pre, "Code example");
  }
}

if (typeof MutationObserver !== "undefined") {
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      markScrollRegions(document);
    });
  }).observe(document.documentElement, { childList: true, subtree: true });
}

/**
 * Links inside Svelte blocks.
 *
 * The preview wraps every Svelte story in a RouterProvider that listens on
 * `window` and calls preventDefault() on EVERY click on an <a>
 * (RouterProvider.svelte, as @storybook/sveltekit's MockProvider did before
 * app#663), so that a component's link does not navigate the preview away. On a docs
 * page that listener is live for the whole document, which made every door,
 * Choose and Status board link dead, and the agent-file links in Start.mdx
 * too. The `hrefs` parameter is the provider's own escape hatch: a matching
 * href runs this callback instead of the default "navigate" action.
 *
 * Only links that say where they go are followed: `target="_top"` (the
 * Handbuch's own cross-page links, docsHref in handbuch/links.ts), and
 * `target="_blank"` or a modifier click (new tab) on a Handbuch address
 * (`?path=`, `kit.json`, `llms*.txt`, under the site root or the Handbook's
 * own folder, see isHandbookAddress) or another site. A relative `?path=`
 * Markdown link has no target: React's docs renderer already routed it
 * before this listener ran, so following it here would navigate twice. A
 * story's own fake product links (`/mitglieder/…`, a fixture Beleg with
 * `target="_blank"`) stay inert and log the provider's "navigate" action, as
 * it intends. A same-page `#anchor` scrolls; a block with its own jump (Choose)
 * stops the event before it reaches `window`.
 *
 * Every story on a docs page mounts its own provider, each with its own
 * window listener, and each calls this callback for the SAME click: Button's
 * page has 15. `followed` makes the first call the only one; without it one
 * Cmd-click opened 14 tabs.
 */
const followed = new WeakSet<Event>();

function followHandbuchLink(to: string, event: MouseEvent) {
  if (followed.has(event)) return;
  followed.add(event);
  const anchor = event
    .composedPath()
    .find((el): el is HTMLAnchorElement => el instanceof HTMLAnchorElement);
  if (!anchor) return;
  const target = anchor.getAttribute("target");
  if (to.startsWith("#")) {
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    document.getElementById(decodeURIComponent(to.slice(1)))?.scrollIntoView({
      block: "start",
      behavior: reduce ? "auto" : "smooth",
    });
    return;
  }
  const url = new URL(to, window.location.href);
  const handbuch =
    url.origin === window.location.origin
      ? isHandbookAddress(url.pathname + url.search) ||
        isAtlasAddress(url.pathname)
      : /^https?:$/.test(url.protocol);
  const newTab =
    target === "_blank" || event.metaKey || event.ctrlKey || event.shiftKey;
  if (handbuch && newTab && (target === "_blank" || target === "_top")) {
    window.open(url.href, "_blank", "noopener");
  } else if (handbuch && target === "_top") {
    (window.top ?? window).location.assign(url.href);
  } else {
    // Not followed here: a story's product link (or a Markdown link React
    // already routed) logs, as the provider does by default.
    action("navigate")(to, event);
  }
}

/**
 * URL args for a select or radio arg (app#549). Storybook maps every URL arg
 * through the arg's `type` before it checks it against `options`, and drops
 * it when the type is one it cannot map: Svelte docgen types a prop such as
 * `engine?: 'mask' | 'smart'` as a union, so `args=engine:smart` silently
 * fell back to the default while `args=disabled:!true` worked. An arg that
 * lists primitive `options` IS an enum, so it is typed as one here; the
 * options check that follows still refuses a value outside the list.
 */
const PRIMITIVE = ["string", "number", "boolean"];
const MAPPED_TYPES = ["string", "enum", "number", "boolean"];
const optionsAreEnums: NonNullable<Preview["argTypesEnhancers"]>[number] = (
  context,
) =>
  Object.fromEntries(
    Object.entries(context.argTypes).map(([key, argType]) => {
      const options = argType.options;
      const typeName = (argType.type as { name?: string } | undefined)?.name;
      const isEnum =
        Array.isArray(options) &&
        options.length > 0 &&
        !argType.mapping &&
        options.every((o) => PRIMITIVE.includes(typeof o)) &&
        !MAPPED_TYPES.includes(typeName ?? "");
      return [
        key,
        isEnum
          ? { ...argType, type: { name: "enum", value: [...options] } }
          : argType,
      ];
    }),
  ) as typeof context.argTypes;

/** The reader's own mode; Light where the browser cannot say (a unit test). */
function systemTheme(): "Light" | "Dark" {
  return typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-color-scheme: dark)").matches
    ? "Dark"
    : "Light";
}

const preview: Preview = {
  argTypesEnhancers: [optionsAreEnums],
  // The addon's automatic axe run is for the maintainers' panel, not for a
  // reader: it fetched the 159 KB axe chunk and ran a full-document scan on
  // every story a visitor opened (HP-5). Manual keeps the panel and its
  // "Run test" button; CI scans through its own specs (axe-stories.spec.ts)
  // and a vitest run reads the `a11y.test` parameter below.
  //
  // The theme starts as the reader's own system mode and is an INITIAL global,
  // not a user one: the URL then carries `globals=theme:` only after an
  // explicit toolbar choice, so a copied link never pins the sender's mode on
  // the recipient. (Set through `updateGlobals` instead, it was written into
  // every first visit's URL.) The manager follows a later OS change while the
  // reader has not chosen (manager.ts).
  initialGlobals: {
    a11y: { manual: true },
    theme: systemTheme(),
    locale: "en",
  },
  // The language the components speak: English (the kit's default) or the
  // reference app's German configuration (de pack, de-DE, EUR, Berlin;
  // Speaks.svelte). A story whose plays read German words pins it with
  // `globals: { locale: "de" }`, which locks the toolbar on that story.
  globalTypes: {
    locale: {
      description: "The language the components speak",
      toolbar: {
        title: "Language",
        icon: "globe",
        items: [
          { value: "en", title: "English" },
          { value: "de", title: "Deutsch" },
        ],
        dynamicTitle: true,
      },
    },
  },
  parameters: {
    auroraRouter: {
      hrefs: { ".*": { asRegex: true, callback: followHandbuchLink } },
    },
    controls: { matchers: { color: /(background|color)$/i, date: /Date$/i } },
    // Sidebar order: one tree, Start → Foundations → Components → Patterns
    // (→ Workshop, which only the internal build carries). Components are
    // grouped by the Atlas's families, in the Atlas's order, so a component
    // sits in the same family on both sites. Start and Foundations have a
    // reading order; everything else is alphabetical by title, and inside one
    // title the file's own order stands (docs first).
    // The function MUST stand inline and self-contained: Storybook parses this
    // file statically and serialises storySort, so a named constant or an
    // outer helper is a build error. The lists are copies of
    // apps/docs/src/lib/kit/taxonomy.ts (whose families come from the Atlas's
    // showcase/groups.ts); tests/unit/kit-story-roots.test.ts holds them equal.
    options: {
      storySort: (a, b) => {
        const roots = [
          "Start",
          "Foundations",
          "Components",
          "Patterns",
          "Workshop",
        ];
        const start = [
          "Welcome",
          "Choose a component",
          "Do and don't",
          "API charter",
          "Context and languages",
        ];
        const foundations = [
          "Color",
          "Theming and brands",
          "Typography",
          "Spacing, radius, canon",
          "Size and density",
          "Icons",
          "Motion",
          "Overlay",
          "Overlay motion",
          "States",
          "Pinned regions",
          "Data visualization",
          "Accessibility",
          "Voice and tone",
          "Cascade layers",
        ];
        // "Charts" and "Public stage" mirror the Atlas's GROUPS (a test holds
        // the lists equal) and are empty in the Handbook on purpose: no
        // Handbook page sits in those families.
        const groups = [
          "Actions",
          "Fields",
          "Choice",
          "Status & identity",
          "Feedback",
          "Overlays",
          "Data display",
          "Charts",
          "Page frames",
          "Public stage",
        ];
        // indexOf, unknown entries last. No helper function and no type
        // annotations: the static parser evaluates this source as JS.
        const pa = a.title.split("/");
        const pb = b.title.split("/");
        const ra = roots.indexOf(pa[0]);
        const rb = roots.indexOf(pb[0]);
        const r = (ra < 0 ? 99 : ra) - (rb < 0 ? 99 : rb);
        if (r !== 0) return r;
        if (pa[0] !== pb[0]) return pa[0].localeCompare(pb[0]);
        const order =
          pa[0] === "Start"
            ? start
            : pa[0] === "Foundations"
              ? foundations
              : pa[0] === "Components"
                ? groups
                : [];
        const oa = order.indexOf(pa[1]);
        const ob = order.indexOf(pb[1]);
        const o = (oa < 0 ? 99 : oa) - (ob < 0 ? 99 : ob);
        if (o !== 0) return o;
        if (a.title !== b.title) {
          return a.title.localeCompare(b.title, "en", { sensitivity: "base" });
        }
        if (a.type !== b.type) return a.type === "docs" ? -1 : 1;
        // Inside one page: Docs, then the Playground, then the file's own
        // order (Primer's scheme: the default story leads).
        if (a.name === "Playground") return b.name === "Playground" ? 0 : -1;
        if (b.name === "Playground") return 1;
        return 0;
      },
    },
    docs: {
      // Every value in this theme is a var(), and the docs page lives inside
      // the preview iframe where those vars resolve — so the page chrome
      // follows Light/Dark without a second switch. See apps/docs/.storybook/theme.ts.
      theme: docsTheme,
      // The page's own table of contents, h2 only, as a right rail. CSS
      // (preview.css) shows it from 1080px up: an 11rem rail at laptop
      // widths, 13rem from 1400px, wider on an ultrawide, where the column
      // otherwise stood as an island in empty ground; below 1080px the Stages
      // need the width. Headings inside a block (doors, groups) are not chapters.
      toc: {
        title: "On this page",
        headingSelector: "h2",
        ignoreSelector: ".docs-story *, .not-prose *, .skip-toc",
      },
    },
    a11y: {
      // 'error' — not 'todo'. A violation fails the story instead of being
      // listed in a panel nobody opens. color-contrast stays ON here: the app's
      // e2e suite disables it (tests/e2e/phase-8-axe-a11y.spec.ts:204) because a
      // full screen carries grounds axe cannot resolve, but a single specimen on
      // a known ground has no such excuse — and
      // docs/design/kit/COMPONENT-ARCHITECTURE.md:256-261 asks for the check to
      // live exactly here.
      test: "error",
      config: { rules: [{ id: "color-contrast", enabled: true }] },
    },
  },
  // The German wrapper (Speaks.svelte) carries both locale packs, the German
  // date phrases and every family's English messages: about 70 KB. Imported
  // here statically, the bundler hoisted all of it into the preview entry,
  // which every reader loads for every story although only the Language
  // toolbar's German needs it. It loads before the first German render
  // instead; the decorator below reads it synchronously.
  loaders: [
    async (ctx) => {
      if (ctx.globals["locale"] === "de" && !speaks)
        speaks = (await import("../src/lib/kit/handbuch/Speaks.svelte"))
          .default;
      return {};
    },
  ],
  beforeEach: (ctx) => {
    beginStory(routerParameters(ctx.parameters));
  },
  decorators: [
    // English is the fallback's own language, so only German wraps the story
    // (a provider, no box of its own).
    (Story, ctx) => {
      if (ctx.globals["locale"] !== "de") return Story();
      if (!speaks)
        throw new Error("Speaks.svelte did not load before a German story");
      return { Component: speaks, props: { lang: "de" } };
    },
    (_Story, ctx) => ({
      Component: RouterProvider,
      props: { hrefs: routerParameters(ctx.parameters)?.hrefs },
    }),
    withThemeByClassName({
      themes: { Light: "", Dark: "dark" },
      defaultTheme: systemTheme(),
      parentSelector: "html",
    }),
  ],
};

export default preview;

// Fence sentinel for tests/unit/kit-app-css-leak.test.ts (the apps/docs/.storybook fence
// in src/app.css). This file is its only writer and the app's CSS must never
// contain it: rotate-[23deg]
