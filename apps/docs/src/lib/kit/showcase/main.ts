import "./showcase.css";
// The sandbox's `$app/state` stand-in (vite.config.ts aliases it). Loading it
// first makes its router Aurora's fallback (app#648), so a FilterChips row or a
// shallow-routed sheet moves the mocked page, as under SvelteKit.
import "$app/state";
import { mount } from "svelte";
import App from "./App.svelte";

const target = document.getElementById("app")!;
// The static text summary (for a fetch without JavaScript) is replaced on mount.
target.textContent = "";
// A #frame= hash makes this page a frame: the single file has one document, so
// its stage frames are this same page, and a moment of the multi-file site is
// framed by the same hash. The site's own stage frames boot frame.html
// (frame-main.ts) and never reach this branch.
if (location.hash.startsWith("#frame=") || window.__SC_FRAME__) {
  const { default: FrameApp } = await import("./FrameApp.svelte");
  mount(FrameApp, { target });
} else {
  mount(App, { target });
}
