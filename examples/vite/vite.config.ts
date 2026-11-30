// A plain Vite + Svelte 5 app, as a consumer outside SvelteKit builds it.
// Aurora needs nothing here but the Tailwind and Svelte plugins and
// one copy of each shared runtime (the package's AGENTS.md, "Peers").
import { svelte } from "@sveltejs/vite-plugin-svelte";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [tailwindcss(), svelte()],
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
