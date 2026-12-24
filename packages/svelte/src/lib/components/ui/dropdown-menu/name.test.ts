import { afterEach, expect, it } from "vitest";
import { nameOf } from "./name.js";

// jsdom has no layout and no `checkVisibility`: this much of it is asked here.
Element.prototype.checkVisibility ??= function (this: Element) {
  for (let el: Element | null = this; el; el = el.parentElement)
    if (getComputedStyle(el).display === "none") return false;
  return true;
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
  ["nothing", "<button></button>", ""],
])("reads %s", (_, html, name) => {
  expect(nameOf(undefined, undefined, trigger(html))).toBe(name);
});

it("the menu's own name comes first", () => {
  const el = trigger('<p id="own">Row</p><button aria-label="Trigger">⋮</button>');
  expect(nameOf("More", undefined, el)).toBe("More");
  expect(nameOf("More", "own", el)).toBe("Row");
});
