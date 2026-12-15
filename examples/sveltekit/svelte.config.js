// Kit 2 reads its configuration here; the options live in kit.config.js.
import config from "./kit.config.js";

const { adapter, ...svelte } = config;

/** @type {import('@sveltejs/kit').Config} */
export default { ...svelte, kit: { adapter } };
