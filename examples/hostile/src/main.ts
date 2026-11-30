// The app's stylesheet first, as most apps import it: it alone has to put
// Aurora's layer order in place, before any component's own stylesheet.
import "./app.css";
import { mount } from "svelte";
import App from "./App.svelte";

mount(App, { target: document.getElementById("app")! });
