// A minimal SvelteKit 2 app consuming Aurora, as the app and app2
// will after the split: the Tailwind plugin, SvelteKit, one copy of each
// shared runtime (the package's AGENTS.md, "Peers").
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [tailwindcss(), sveltekit()],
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
