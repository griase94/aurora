/**
 * Which controls a Tab stops on, and when it leaves the surface. Every case
 * names its elements; none asks the code under test for the next stop.
 */
import { afterEach, describe, expect, it } from "vitest";
import { tabbables, tabGoesOn, tabLeaves } from "./focus-exit.js";

afterEach(() => document.body.replaceChildren());

function mount(html: string): HTMLElement {
  const root = document.createElement("div");
  root.tabIndex = -1;
  root.innerHTML = html;
  document.body.append(root);
  return root;
}
const el = (id: string) => document.getElementById(id)!;
const ids = (root: HTMLElement) => tabbables(root).map((e) => e.id);

describe("tabbables", () => {
  it("skips what cannot take focus", () => {
    const root = mount(`
      <button id="a">a</button>
      <button id="b" disabled>b</button>
      <div style="display: none"><p><button id="c">c</button></p></div>
      <div hidden><button id="d">d</button></div>
      <button id="e" style="visibility: hidden">e</button>
      <h2 id="f" tabindex="-1">f</h2>
      <a id="g">g</a>
      <a id="h" href="#x">h</a>`);
    expect(ids(root)).toEqual(["a", "h"]);
  });

  it("skips a hidden ancestor's controls without checkVisibility too", () => {
    const root = mount(`
      <button id="a">a</button>
      <div style="display: none"><p><button id="b">b</button></p></div>`);
    for (const id of ["a", "b"])
      Object.defineProperty(el(id), "checkVisibility", { value: undefined });
    expect(ids(root)).toEqual(["a"]);
  });

  it("skips the controls of a disabled fieldset", () => {
    const root = mount(`
      <button id="a">a</button>
      <fieldset disabled><button id="b">b</button></fieldset>`);
    // The test DOM's `:disabled` reads the element's own attribute only.
    const matches = el("b").matches.bind(el("b"));
    el("b").matches = (selector: string) => selector === ":disabled" || matches(selector);
    expect(ids(root)).toEqual(["a"]);
  });

  it.each(["", "true", "plaintext-only"])('takes contenteditable="%s"', (value) => {
    const root = mount(`<div id="a" tabindex="0" contenteditable="${value}">a</div>`);
    expect(ids(root)).toEqual(["a"]);
  });

  it("stops once per radio group", () => {
    const root = mount(`
      <input id="a" type="radio" name="g" />
      <input id="b" type="radio" name="g" checked />
      <input id="c" type="radio" name="h" />
      <input id="d" type="radio" name="h" />`);
    expect(ids(root)).toEqual(["b", "c"]);
  });
});

describe("tabLeaves", () => {
  it("forward from the last stop, backward from the first", () => {
    const root = mount(`<button id="a">a</button><button id="b">b</button>`);
    expect(tabLeaves(root, el("a"), false)).toBe(false);
    expect(tabLeaves(root, el("b"), false)).toBe(true);
    expect(tabLeaves(root, el("a"), true)).toBe(true);
    expect(tabLeaves(root, el("b"), true)).toBe(false);
  });

  it("from the surface itself: backward, and forward when it holds no stop", () => {
    const root = mount(`<button id="a">a</button>`);
    expect(tabLeaves(root, root, false)).toBe(false);
    expect(tabLeaves(root, root, true)).toBe(true);
    const text = mount("text");
    expect(tabLeaves(text, text, false)).toBe(true);
  });

  it("counts a focused title by where it stands", () => {
    const root = mount(`
      <button id="x">x</button>
      <h2 id="title" tabindex="-1">title</h2>
      <button id="a">a</button>`);
    expect(tabLeaves(root, el("title"), false)).toBe(false);
    expect(tabLeaves(root, el("title"), true)).toBe(false);
    el("x").remove();
    expect(tabLeaves(root, el("title"), true)).toBe(true);
    el("a").remove();
    expect(tabLeaves(root, el("title"), false)).toBe(true);
  });

  it("leaves a radio group from whichever radio has focus", () => {
    const root = mount(`
      <input id="a" type="radio" name="g" />
      <input id="b" type="radio" name="g" />
      <input id="c" type="radio" name="g" />`);
    // Shift+Tab into an unchecked group lands on its last radio.
    expect(tabLeaves(root, el("c"), true)).toBe(true);
    expect(tabLeaves(root, el("a"), false)).toBe(true);
    root.insertAdjacentHTML("afterbegin", `<button id="x">x</button>`);
    expect(tabLeaves(root, el("c"), true)).toBe(false);
  });

  it("ignores a last control that is not rendered", () => {
    const root = mount(`
      <button id="a">a</button>
      <div style="display: none"><button id="b">b</button></div>`);
    expect(tabLeaves(root, el("a"), false)).toBe(true);
  });
});

describe("tabGoesOn", () => {
  /** An overlay of a kind, with a trigger as its last control or before one. */
  function around(attrs: string, last = true) {
    mount(`<div data-overlay-surface ${attrs}>
      <button id="x">x</button><button id="trigger">trigger</button>${last ? "" : `<button id="next">next</button>`}
    </div>`);
    el("trigger").focus();
    const heard: string[] = [];
    el("trigger").parentElement!.addEventListener("keydown", (e) => {
      heard.push(e.key);
      if (attrs.includes("data-keeps")) e.preventDefault();
    });
    return heard;
  }

  it("on the page, and before another control, the browser moves on", () => {
    mount(`<button id="trigger">trigger</button>`);
    expect(tabGoesOn(el("trigger"), null)).toBe(false);
    document.body.replaceChildren();
    const heard = around(`aria-modal="true"`, false);
    expect(tabGoesOn(el("trigger"), null)).toBe(false);
    expect(heard).toEqual([]);
  });

  it("a modal goes round to its first control", () => {
    around(`aria-modal="true"`);
    expect(tabGoesOn(el("trigger"), null)).toBe(true);
    expect(document.activeElement).toBe(el("x"));
  });

  it("so does a popover that keeps Tab inside, and a modal of an app's own", () => {
    around("data-traps-focus");
    expect(tabGoesOn(el("trigger"), null)).toBe(true);
    expect(document.activeElement).toBe(el("x"));
    document.body.replaceChildren();
    mount(`<div aria-modal="true"><button id="x">x</button><button id="trigger">trigger</button></div>`);
    expect(tabGoesOn(el("trigger"), null)).toBe(true);
    expect(document.activeElement).toBe(el("x"));
  });

  it("a surface that leaves from inside the modal has no stops any more", () => {
    mount(`<div aria-modal="true">
      <button id="x">x</button><button id="trigger">trigger</button>
      <div id="leaving"><button id="inside">inside</button></div>
    </div>`);
    expect(tabGoesOn(el("trigger"), el("leaving"))).toBe(true);
    expect(document.activeElement).toBe(el("x"));
  });

  it("another surface hears the Tab, and says whether the browser moves on", () => {
    const heard = around("");
    expect(tabGoesOn(el("trigger"), null)).toBe(false);
    expect(heard).toEqual(["Tab"]);
    document.body.replaceChildren();
    around("data-keeps");
    expect(tabGoesOn(el("trigger"), null)).toBe(true);
  });
});
