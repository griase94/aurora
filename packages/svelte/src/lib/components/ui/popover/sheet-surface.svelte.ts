/**
 * The docked surface, loaded on its own: a page whose popovers only ever
 * anchor never downloads the Sheet. A Popover asks for it as soon as its
 * presentation resolves to a sheet, so it is there before the first tap.
 * Browser only: the server never resolves a sheet.
 */
type Surface = typeof import("./popover-sheet.svelte").default;

let surface = $state.raw<Surface | null>(null);
let loading: Promise<boolean> | undefined;

/** The docked surface once loaded, else null. Reactive. */
export const popoverSheet = {
  get current(): Surface | null {
    return surface;
  },
};

/** Load it once; false when it could not be loaded (the popover then stays anchored). */
export function loadPopoverSheet(): Promise<boolean> {
  loading ??= import("./popover-sheet.svelte").then((m) => {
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
