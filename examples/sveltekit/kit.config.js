// The app's SvelteKit configuration, written once for both majors: kit 3
// takes it as the options of the `sveltekit()` Vite plugin (vite.config.ts)
// and refuses a svelte.config.js; kit 2 reads it through svelte.config.js.
// scripts/sveltekit-consumer.mjs drops svelte.config.js on kit 3.
import adapter from "@sveltejs/adapter-node";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";

export default {
  preprocess: vitePreprocess(),
  compilerOptions: { runes: true },
  adapter: adapter(),
};
