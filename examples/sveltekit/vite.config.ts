// A minimal SvelteKit app consuming Aurora, as the app and app2
// will after the split: the Tailwind plugin, SvelteKit, one copy of each
// shared runtime (the package's AGENTS.md, "Peers"). It builds on kit 3 and,
// in the SvelteKit consumer lane (scripts/sveltekit-consumer.mjs), on kit 2:
// kit 3 takes the configuration as the plugin's options, kit 2 reads the
// svelte.config.js the lane writes and takes none.
import { VERSION } from "@sveltejs/kit";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import config from "./kit.config.js";

// Cast: kit 2's types declare `sveltekit()` without options.
const kit = sveltekit as (
  options?: typeof config,
) => ReturnType<typeof sveltekit>;

export default defineConfig({
  plugins: [
    tailwindcss(),
    Number.parseInt(VERSION, 10) >= 3 ? kit(config) : kit(),
  ],
  resolve: {
    dedupe: [
      "svelte",
      "bits-ui",
      "@lucide/svelte",
      "svelte-sonner",
      "tailwind-merge",
      "@internationalized/date",
    ],
  },
  preview: { host: "127.0.0.1" },
});
