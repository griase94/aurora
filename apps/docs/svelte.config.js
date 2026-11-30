// The docs app compiles Svelte as the app does (svelte.config.js at the repo
// root): runes everywhere but in node_modules. No SvelteKit config: the
// Handbuch's Storybook runs on @storybook/svelte-vite (app#663).

/** @type {import('@sveltejs/vite-plugin-svelte').SvelteConfig} */
const config = {
  compilerOptions: {
    runes: ({ filename }) =>
      filename.split(/[/\\]/).includes("node_modules") ? undefined : true,
  },
};

export default config;
