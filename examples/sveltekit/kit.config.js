// The app's SvelteKit configuration, written once for both majors. Kit 3
// takes the two parts together as the options of the `sveltekit()` Vite
// plugin (vite.config.ts) and refuses a svelte.config.js. Kit 2, which the
// SvelteKit consumer lane also builds, reads them through the
// svelte.config.js that scripts/sveltekit-consumer.mjs writes for it, the
// kit options under `kit`.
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
