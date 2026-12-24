/**
 * The menu's sheet, loaded on its own: a page whose menus only ever stand
 * beside their triggers never downloads the Sheet. A menu asks for it as soon
 * as its presentation resolves to a sheet, so it is there before the first
 * tap. Browser only: the server never draws an open menu.
 */
type Surface = typeof import("./dropdown-menu-sheet.svelte").default;

let surface = $state.raw<Surface | null>(null);
let loading: Promise<boolean> | undefined;

/** The sheet once loaded, else null. Reactive. */
export const menuSheet = {
  get current(): Surface | null {
    return surface;
  },
};

/** Load it once; false when it could not be loaded (the menu then stays beside its trigger). */
export function loadMenuSheet(): Promise<boolean> {
  loading ??= import("./dropdown-menu-sheet.svelte").then(
    (m) => {
      surface = m.default;
      return true;
    },
    () => {
      loading = undefined;
      return false;
    },
  );
  return loading;
}
