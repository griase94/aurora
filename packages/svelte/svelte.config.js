// svelte-package's config for @griase94/aurora-svelte. The app does
// not read it: inside this repo the app compiles the sources with its own
// svelte.config.js. The package build strips TypeScript from each
// component's script and leaves the styles to the consumer's Tailwind.
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";

/** @type {import('@sveltejs/kit').Config} */
export default {
  preprocess: vitePreprocess({ script: true, style: false }),
  compilerOptions: { runes: true },
};
