// The hostile consumer's own Tailwind config, the JavaScript config a
// Tailwind 3 app carries into Tailwind 4 through `@config`: its own content
// globs and its own theme extension. Aurora's classes must not depend on
// either: the package scans itself.
/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{svelte,ts}"],
  theme: {
    extend: {
      colors: { legacy: "#4a148c" },
      fontFamily: { display: ["Palatino", "Georgia", "serif"] },
    },
  },
};
