// The frame entry (frame.html): mounts the frame's app and nothing of the
// page's shell. Stage frames load this, not index.html.
import "./showcase.css";
import "$app/state";
import { mount } from "svelte";
import FrameApp from "./FrameApp.svelte";

mount(FrameApp, { target: document.getElementById("app")! });
