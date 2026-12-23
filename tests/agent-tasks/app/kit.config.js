import adapter from "@sveltejs/adapter-node";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";

export default {
  preprocess: vitePreprocess(),
  compilerOptions: { runes: true },
  adapter: adapter(),
  // SvelteKit 3 has no $lib of its own any more
  alias: { $lib: "src/lib" },
};
