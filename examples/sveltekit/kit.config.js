// The app's SvelteKit configuration, written once for both majors: kit 3
// takes the two parts together as the options of the `sveltekit()` Vite
// plugin (vite.config.ts) and refuses a svelte.config.js; kit 2 reads them
// through svelte.config.js, the kit options under `kit`.
// scripts/sveltekit-consumer.mjs drops svelte.config.js on kit 3.
import adapter from "@sveltejs/adapter-node";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";

/** Svelte's own options (vite-plugin-svelte). */
export const svelte = {
  preprocess: vitePreprocess(),
  compilerOptions: { runes: true },
};

/** SvelteKit's options: `kit.*` on kit 2, top-level plugin options on kit 3. */
export const kit = { adapter: adapter() };

export default { ...svelte, ...kit };
