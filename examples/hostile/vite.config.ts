// The hostile consumer: a Vite + Svelte 5 app with a legacy
// stylesheet and a Tailwind config of its own (src/app.css). The build is
// the plain fixture's; the hostility is all in the CSS.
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
