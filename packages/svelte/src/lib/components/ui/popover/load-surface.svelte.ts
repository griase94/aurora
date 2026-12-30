/**
 * The popover's surface, loaded on its own: placing it, its focus and its
 * dismissal are most of a popover's code, and a page needs none of it before
 * something opens. Popover.Content asks for it as soon as the page runs;
 * once here, every popover of the page draws at once.
 * Browser only: the server draws no surface.
 */
type Surface = typeof import("./popover-surface.svelte").default;

let surface = $state.raw<Surface | null>(null);
let loading: Promise<boolean> | undefined;

/** The surface once loaded, else null. Reactive. */
export const popoverSurface = {
  get current(): Surface | null {
    return surface;
  },
};

/** Load it once; false when it could not be loaded. */
export function loadPopoverSurface(): Promise<boolean> {
  loading ??= import("./popover-surface.svelte").then((m) => {
      surface = m.default;
      return true;
    })
    // Also where an app has caught Vite's error and there is no module.
    .catch(() => {
      loading = undefined;
      return false;
    });
  return loading;
}
