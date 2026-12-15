// Kit 2 reads its configuration here; the options live in kit.config.js.
import { kit, svelte } from "./kit.config.js";

/** @type {import('@sveltejs/kit').Config} */
export default { ...svelte, kit };
