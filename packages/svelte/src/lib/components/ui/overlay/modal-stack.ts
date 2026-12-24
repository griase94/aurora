/**
 * The open modal surfaces, bottom first. Client only: surfaces register from
 * an effect, never during server rendering.
 *
 * Nesting is by component tree, not by time of opening: a modal that opens
 * over another must be rendered inside the parent's Content, so the parent
 * steps back and there is one scrim. A modal that opens over another while
 * its own Content carries no `data-nested` was rendered beside it instead;
 * that raises one dev warning.
 */
import { DEV } from "esm-env";

/** The warning a modal opened over another without nesting raises in dev. */
export const UNNESTED_MODAL_WARNING =
  "Aurora: a modal opened over another modal without nesting: render it inside the parent's Content.";

const stack: HTMLElement[] = [];
const watchers = new Set<() => void>();
/** A copy, so a watcher may stop watching while it is told. */
const tell = () => [...watchers].forEach((run) => run());

/** The open modal surfaces, bottom first (a copy). */
export function openModals(): readonly HTMLElement[] {
  return [...stack];
}

/** The top open modal surface, or `null`. */
export function topModal(): HTMLElement | null {
  return stack.at(-1) ?? null;
}

/** Run `onChange` whenever a modal surface opens or closes; returns the way to stop. */
export function watchModals(onChange: () => void): () => void {
  watchers.add(onChange);
  return () => void watchers.delete(onChange);
}

/**
 * Register `surface` (a modal Content's element) as open; returns the
 * function that removes it. In dev, warns once when it opens over another
 * open modal without `data-nested`. A surface inside an OverlayScope is a
 * preview and neither warns nor is warned about.
 */
export function pushOpenModal(surface: HTMLElement): () => void {
  if (typeof window === "undefined") return () => {};
  const scoped = !!surface.closest("[data-overlay-scope]");
  const under = stack.filter((s) => !s.closest("[data-overlay-scope]"));
  if (DEV && !scoped && under.length > 0 && !surface.hasAttribute("data-nested"))
    console.warn(UNNESTED_MODAL_WARNING);
  stack.push(surface);
  tell();
  let done = false;
  return () => {
    if (done) return;
    done = true;
    const i = stack.lastIndexOf(surface);
    if (i >= 0) stack.splice(i, 1);
    tell();
  };
}
