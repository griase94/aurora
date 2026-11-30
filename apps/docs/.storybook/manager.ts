import React from "react";
import { addons, types, useStorybookState } from "storybook/manager-api";
import { GLOBALS_UPDATED, SET_GLOBALS } from "storybook/internal/core-events";
import { atlasHref } from "../src/lib/kit/handbuch/links";
import { currentPath } from "./legacy-ids";
import { DARK, darkTheme, LIGHT, lightTheme } from "./theme";

/**
 * An old page address (a bookmark, an agent's cache, a link from before the
 * sidebar became one tree) is rewritten to its current id before Storybook's
 * router reads the URL, so it opens its page instead of "not found".
 */
{
  const url = new URL(window.location.href);
  const path = url.searchParams.get("path");
  const next = path ? currentPath(path) : null;
  if (next) {
    url.searchParams.set("path", next);
    window.history.replaceState(window.history.state, "", url);
  }
}

/**
 * The manager chrome follows the SAME Light/Dark choice as the preview.
 *
 * The spike shipped light chrome around a dark canvas, which reads as a bug in
 * the site rather than as a limit of the tool. Two inputs, in this order:
 *
 *  1. `prefers-color-scheme` decides the chrome before any story has rendered
 *     (the toolbar global is not readable at manager boot).
 *  2. The `theme` global takes over the moment the preview announces it. It
 *     starts as the system mode (preview.ts), so the two agree; `SET_GLOBALS`
 *     fires once when the preview boots and `GLOBALS_UPDATED` on every later
 *     change, so the chrome catches the initial value and every toggle.
 *
 * `addons.setConfig` is called repeatedly on purpose: it writes into the
 * manager's config store, and the store is what the chrome renders from.
 */

const media = window.matchMedia("(prefers-color-scheme: dark)");

/** Null until the preview has told us; then "Light" | "Dark". */
let fromToolbar: string | null = null;

/**
 * The brand leads to the Atlas, the Aurora site the Handbook is part of; a
 * Handbook served alone keeps it on its own front page.
 */
const brandUrl =
  atlasHref(undefined, new URL(".", location.href).pathname) ?? "./";

function apply() {
  const dark = fromToolbar === null ? media.matches : fromToolbar === "Dark";
  document.documentElement.dataset["auroraMode"] = dark ? "dark" : "light";
  addons.setConfig({
    theme: { ...(dark ? darkTheme : lightTheme), brandUrl },
    // Re-stated on every call rather than set once in a second setConfig():
    // a later call REPLACES the stored config, so a lone `{ theme }` would
    // drop the sidebar settings on the first theme change.
    sidebar: { showRoots: true },
  });
}

function readGlobals(payload: unknown) {
  const globals = (payload as { globals?: Record<string, unknown> })?.globals;
  const theme = globals?.["theme"];
  if (typeof theme === "string" && theme.length > 0) {
    fromToolbar = theme;
    apply();
  }
}

/**
 * The preview's globals reach the manager through the API: the channel does
 * not exist yet when this file first runs (`addons.getChannel()` at the top
 * level is a stub), so the listeners are registered once the manager is up.
 * `SET_GLOBALS` fires when the preview boots, `GLOBALS_UPDATED` on every
 * change. The manager never writes the theme global itself.
 */
addons.register("aurora/theme-follow", (api) => {
  api.on(SET_GLOBALS, readGlobals);
  api.on(GLOBALS_UPDATED, readGlobals);
  // The preview may have spoken before this registered.
  const now = api.getGlobals?.() as Record<string, unknown> | undefined;
  if (now) readGlobals({ globals: now });
});

// No listener on the OS appearance: a change at dusk must not reload a page the
// reader is in the middle of (it would lose the scroll position and every
// Playground knob). Chrome and page keep the mode they booted in, which is the
// OS mode of that moment, and the next load adopts the new one. A toolbar
// choice switches both live, through the preview's `theme` global above.
apply();

/**
 * The browser tab names the site, not the tool: Storybook writes
 * "Start / Welcome - Docs ⋅ Storybook" on every navigation and has no setting
 * for the suffix, so the title is rewritten each time Storybook sets it.
 */
const SUFFIX = /\s*⋅\s*Storybook$/;
function retitle() {
  if (!SUFFIX.test(document.title)) return;
  // "Components / Actions / Button - Docs" → "Button"; a story view
  // "… / Button - Playground" → "Button: Playground". The Atlas names its tabs
  // "Button · Aurora", so the Handbook's is "Button · Aurora Handbook".
  const last = document.title.replace(SUFFIX, "").split(" / ").at(-1) ?? "";
  const dash = last.lastIndexOf(" - ");
  const name = dash < 0 ? last : last.slice(0, dash);
  const view = dash < 0 ? "" : last.slice(dash + 3);
  document.title = `${view && view !== "Docs" ? `${name}: ${view}` : name} · Aurora Handbook`;
}
// The head, not the <title> element: Storybook may replace the element.
new MutationObserver(retitle).observe(document.head, {
  childList: true,
  characterData: true,
  subtree: true,
});
retitle();

/**
 * The Atlas's sidebar grammar for Storybook's sidebar: node
 * icons in quiet ink instead of Storybook's orange and teal, the selected row
 * a `--secondary` pill with ink text, and the brand block laid out like the
 * Atlas's top bar. The selectors are Storybook's documented sidebar hooks
 * (`.sidebar-item`, `data-selected`, `.sidebar-header`, `.sidebar-subheading`);
 * a Storybook patch that renames one leaves Storybook's own look, never a
 * broken page.
 */
const css = (t: typeof LIGHT | typeof DARK) => {
  const p = `:root[data-aurora-mode="${t === DARK ? "dark" : "light"}"]`;
  return `
  ${p} { color-scheme: ${t === DARK ? "dark" : "light"}; }
  ${p} .sidebar-item { color: ${t.ink700}; }
  ${p} .sidebar-item svg { color: ${t.ink500} !important; }
  /* Hover is the lighter half of the selected pill, and only where a pointer can hover: on touch a tapped row would keep it and read as a second selection. */
  @media (hover: hover) {
    ${p} .sidebar-item:hover { background: color-mix(in oklab, ${t.secondary} 55%, transparent) !important; color: ${t.ink900}; }
  }
  ${p} .sidebar-item[data-selected="true"],
  ${p} .sidebar-item[data-selected="true"]:hover {
    background: ${t.secondary} !important;
    color: ${t.ink900} !important;
    font-weight: 600;
  }
  ${p} .sidebar-item[data-selected="true"] svg { color: ${t.primaryText} !important; }
  ${p} .sidebar-subheading { color: ${t.ink500}; letter-spacing: 0.06em; }
  ${p} .aurora-brand { display: inline-flex; align-items: center; gap: 0.5rem; color: ${t.ink900}; font-size: 15px; line-height: 1; }
  ${p} .aurora-brand-name { font-weight: 600; }
  ${p} .aurora-brand-dot { color: ${t.ink500}; }
  ${p} .aurora-brand-site { font-weight: 500; color: ${t.ink700}; }
  ${p} .aurora-atlas-link {
    display: inline-flex; align-items: center; gap: 0.25rem; min-height: 28px;
    padding: 0 0.5rem; border-radius: 6px; font-size: 13px; font-weight: 500;
    color: ${t.ink700}; text-decoration: none; white-space: nowrap;
  }
  ${p} .aurora-atlas-link:hover { background: ${t.secondary}; color: ${t.ink900}; }
  ${p} .aurora-atlas-link:focus-visible { outline: 2px solid ${t.primaryText}; outline-offset: 2px; }
`;
};
const style = document.createElement("style");
style.id = "aurora-manager";
function paint() {
  style.textContent =
    css(LIGHT) +
    css(DARK) +
    // Below 600px the story view's toolbar (zoom readout, tools) leaves no room
    // for the long label or the arrow: the short label, tighter padding with a margin that keeps it off the edge, and
    // a 44px touch target that reaches past the 28px box without moving it.
    "@media (max-width: 600px) { .aurora-atlas-long, .aurora-atlas-arrow { display: none; } .aurora-atlas-link { padding: 0 0.25rem; margin-right: 0.25rem; } }" +
    "@media (pointer: coarse) { .aurora-atlas-link { position: relative; } .aurora-atlas-link::after { content: ''; position: absolute; inset: -8px -4px; } }";
}
paint();
document.head.append(style);

/**
 * The route back to the Atlas: a toolbar link on every page. On a
 * story view of a component whose Atlas page exists it reads "View in Atlas"
 * and goes there; everywhere else it reads "Atlas" and goes to the front door
 * (a docs page carries its own "View in Atlas" in the header, so the two never
 * stand side by side, and a page without an Atlas page never links a dead
 * address). Absent when no Atlas is served beside the Handbook. Below 600px
 * the label is always the short one and the arrow goes (the toolbar at 390 overflowed).
 */
let atlasPages: Record<string, string> | null | undefined;
const atlasListeners = new Set<() => void>();
function loadAtlasPages() {
  if (atlasPages !== undefined) return;
  atlasPages = null;
  fetch(new URL("kit-atlas.json", location.href))
    .then((r) => (r.ok ? r.json() : null))
    .then((json: Record<string, string> | null) => {
      atlasPages = json;
      atlasListeners.forEach((l) => l());
    })
    .catch(() => undefined);
}

addons.register("aurora/atlas-link", () => {
  if (brandUrl === "./") return;
  addons.add("aurora/atlas-link/tool", {
    type: types.TOOLEXTRA,
    title: "Open in the Atlas",
    render: function AtlasLink() {
      const state = useStorybookState();
      const [, rerender] = React.useReducer((n: number) => n + 1, 0);
      React.useEffect(() => {
        atlasListeners.add(rerender);
        loadAtlasPages();
        return () => void atlasListeners.delete(rerender);
      }, []);
      const entry = state.storyId ? state.index?.[state.storyId] : undefined;
      const title = entry && "title" in entry ? entry.title : "";
      const id = state.viewMode === "story" ? atlasPages?.[title] : undefined;
      const href =
        atlasHref(id, new URL(".", location.href).pathname) ?? brandUrl;
      const name = title.split("/").at(-1);
      return React.createElement(
        "a",
        {
          className: "aurora-atlas-link",
          href,
          target: "_top",
          title: id ? `${name} in the Aurora Atlas` : "The Aurora Atlas",
        },
        id
          ? React.createElement(
              "span",
              { className: "aurora-atlas-long" },
              "View in ",
            )
          : null,
        "Atlas",
        React.createElement(
          "span",
          { className: "aurora-atlas-arrow", "aria-hidden": true },
          " ↗",
        ),
      );
    },
  });
});
