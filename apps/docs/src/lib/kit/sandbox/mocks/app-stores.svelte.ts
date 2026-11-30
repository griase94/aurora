// $app/stores stand-in, derived from the $app/state mock.
import { readable } from "svelte/store";
import { page as pageState } from "./app-state.svelte";

export const page = {
  subscribe(run: (v: typeof pageState) => void) {
    return readable(pageState).subscribe(run);
  },
};
export const navigating = readable(null);
export const updated = {
  subscribe: readable(false).subscribe,
  check: async () => false,
};
export function getStores() {
  return { page, navigating, updated };
}
