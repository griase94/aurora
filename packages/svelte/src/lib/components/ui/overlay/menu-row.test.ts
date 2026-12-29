/** A row that leaves with its menu: no place for focus while the menu is on its way out. */
import { afterEach, expect, it } from "vitest";
import { menuButtonOf, nameMenuButton, rowLeaving } from "./menu-row.js";

afterEach(() => (document.body.innerHTML = ""));

const row = () => document.querySelector("#row")!;

it.each([
  ["open, its dialog closing", "a Trigger", '<div role="menu" data-state="open"><div id="row" role="menuitem" data-state="closed"></div></div>', false],
  ["open", "beside its trigger", '<div role="menu" data-state="open"><div id="row" role="menuitem"></div></div>', false],
  ["closing", "beside its trigger", '<div role="menu" data-state="closed"><div id="row" role="menuitem"></div></div>', true],
  ["closing", "as a sheet", '<div data-state="closed"><div role="menu"><div id="row" role="menuitemcheckbox" data-state="checked"></div></div></div>', true],
  ["closed", "no menu's", '<div data-state="closed"><button id="row"></button></div>', false],
])("%s, %s", (_state, _where, html, leaving) => {
  document.body.innerHTML = html;
  expect(rowLeaving(row())).toBe(leaving);
});

it("names the button of its own menu, out of the page as well", () => {
  document.body.innerHTML = '<button></button><div role="menu"><div id="row" role="menuitem"></div></div>';
  const [button, menu, item] = [document.querySelector("button"), document.querySelector('[role="menu"]')!, row()];
  expect(menuButtonOf(item)).toBeNull();
  nameMenuButton(menu, () => button);
  expect(menuButtonOf(item)).toBe(button);
  menu.remove();
  expect(menuButtonOf(item)).toBe(button);
  expect(menuButtonOf(button)).toBeNull();
});
