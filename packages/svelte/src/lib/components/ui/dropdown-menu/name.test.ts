import { afterEach, expect, it } from "vitest";
import { nameOf } from "./name.js";

// This DOM has no layout and no `checkVisibility`: this much of it is asked here.
const display = (el: Element) => getComputedStyle(el).display;
const gone = (el: Element | null): boolean => !!el && (display(el) === "none" || gone(el.parentElement));
Element.prototype.checkVisibility ??= function (this: Element) {
  return display(this) !== "contents" && !gone(this);
};

afterEach(() => document.body.replaceChildren());

function trigger(html: string): HTMLElement {
  document.body.innerHTML = html;
  return document.querySelector<HTMLElement>("button")!;
}

it.each([
  ["its label", '<button aria-label=" Actions for Anna Huber ">⋮</button>', "Actions for Anna Huber"],
  ["the elements it names", '<p id="a">Actions for</p><p id="b">Anna Huber</p><button aria-labelledby="a b" aria-label="x">⋮</button>', "Actions for Anna Huber"],
  ["a hidden element it names", '<p id="a" aria-hidden="true">Actions</p><button aria-labelledby="a">⋮</button>', "Actions"],
  ["its text, a word per element", "<button><span>Sort:</span><span>Newest</span></button>", "Sort: Newest"],
  ["without what is hidden", '<button>Sort<span aria-hidden="true">▾</span></button>', "Sort"],
  ["the words of an image", '<button><img alt="Anna Huber" /></button>', "Anna Huber"],
  ["an icon that is labelled", '<button><svg aria-label="More"></svg></button>', "More"],
  ["its title, when nothing else speaks", '<button title="More"><span aria-hidden="true">⋮</span></button>', "More"],
  ["without what does not show", '<button>Export<span style="display: none"> as a file</span></button>', "Export"],
  ["a label that never shows", '<p id="a" style="display: none"><span>Actions</span></p><button aria-labelledby="a">⋮</button>', "Actions"],
  ["a label without a box of its own", '<button><span style="display: contents">Actions</span></button>', "Actions"],
  ["nothing", "<button></button>", ""],
])("reads %s", (_, html, name) => {
  expect(nameOf(undefined, undefined, trigger(html))).toBe(name);
});

it("the menu's own name comes first", () => {
  const el = trigger('<p id="own">Row</p><button aria-label="Trigger">⋮</button>');
  expect(nameOf("More", undefined, el)).toBe("More");
  expect(nameOf("More", "own", el)).toBe("Row");
});
