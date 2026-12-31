import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { watchFocus } from "./focus-rests.js";

let root: HTMLElement;
let frames: (() => void)[];
let stop: () => void;
const el = (id: string) => document.getElementById(id)!;
const rests = () => root.hasAttribute("data-focus-rests");
const frame = () => frames.splice(0).forEach((run) => run());

beforeEach(() => {
  frames = [];
  vi.stubGlobal("requestAnimationFrame", (run: () => void) => frames.push(run));
  vi.stubGlobal("cancelAnimationFrame", (id: number) => (frames[id - 1] = () => {}));
  document.body.innerHTML = `<div id="shell">
    <div data-slot="app-shell-topbar"><a id="home" href="#x">Home</a><button id="bell">Bell</button><input id="search" /></div>
    <main><a id="page" href="#y">Page</a></main>
  </div>`;
  root = el("shell");
  stop = watchFocus(root);
});

afterEach(() => {
  stop();
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

describe("watchFocus", () => {
  it("marks the end of the moment two frames after a control of the frame took the focus", () => {
    el("home").focus();
    expect(rests()).toBe(false);
    frame();
    expect(rests()).toBe(false);
    frame();
    expect(rests()).toBe(true);
  });

  it("starts the next control's moment before that control has the focus", () => {
    el("home").focus();
    frame();
    frame();
    let atFocus: boolean | undefined;
    el("bell").addEventListener("focus", () => (atFocus = rests()));
    el("bell").focus();
    expect(atFocus).toBe(false);
    expect(rests()).toBe(false);
  });

  it("ends it at once on a press or Enter, before the link's own handler runs", () => {
    let atClick: boolean | undefined;
    el("home").addEventListener("click", (e) => {
      e.preventDefault();
      atClick = rests();
    });
    el("home").focus();
    el("home").click();
    expect(atClick).toBe(true);
  });

  it("keeps it for a text field while somebody types, until Enter", () => {
    const search = el("search");
    const key = (name: string) => search.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true }));
    search.focus();
    frame();
    frame();
    expect(rests()).toBe(false);
    key("Enter");
    expect(rests()).toBe(true);
    key("a");
    expect(rests()).toBe(false);
  });

  it("keeps the room for a pressed link's jump while the focus goes back to a button of the frame", () => {
    el("home").addEventListener("click", (e) => e.preventDefault());
    el("home").focus();
    el("home").click();
    el("bell").focus();
    expect(rests()).toBe(true);
    frame();
    frame();
    el("search").focus();
    expect(rests()).toBe(false);
  });

  it("ends by time for a checkbox, which nobody types into", () => {
    (el("search") as HTMLInputElement).type = "checkbox";
    el("search").focus();
    frame();
    frame();
    expect(rests()).toBe(true);
  });

  it("clears a mark left by a control that went away with the focus", () => {
    root.setAttribute("data-focus-rests", "");
    el("page").focus();
    expect(rests()).toBe(false);
  });

  it("leaves the page's own controls alone", () => {
    el("page").focus();
    frame();
    frame();
    expect(rests()).toBe(false);
  });
});
