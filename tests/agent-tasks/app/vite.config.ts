import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import config from "./kit.config.js";

export default defineConfig({
  plugins: [tailwindcss(), sveltekit(config)],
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
});
