// @vitest-environment node
import { describe, expect, it } from "vitest";
import { Window } from "happy-dom";
import {
  formatRadius,
  frameUrl,
  measureFrame,
} from "../../apps/docs/src/lib/kit/handbuch/frame";

describe("Stage radius readout", () => {
  const box = { width: 84, height: 44 };

  it("reads a pill as full, not as 3.35544e+07px", () => {
    expect(formatRadius("33554400px", box)).toBe("full");
  });

  it("keeps a plain radius and rounds to 0.1", () => {
    expect(formatRadius("10px", box)).toBe("10px");
    expect(formatRadius("0px", box)).toBe("0px");
    expect(formatRadius("6.04px", box)).toBe("6px");
  });

  it("lists corners only when they differ", () => {
    expect(formatRadius("10px 10px 0px 0px", box)).toBe("10px 10px 0px 0px");
  });

  it("passes through a value it cannot parse and handles a missing one", () => {
    expect(formatRadius("50%", box)).toBe("50%");
    expect(formatRadius(undefined, box)).toBe("—");
  });
});

describe("Stage box readout", () => {
  /**
   * happy-dom lays nothing out, so each element states its box in `data-box`
   * ("w h"); an element without one has no box, like a collapsed wrapper.
   */
  function frame(html: string): Document {
    const window = new Window();
    const doc = window.document as unknown as Document;
    doc.body.innerHTML = `<div id="storybook-root">${html}</div>`;
    const proto = (window as unknown as { Element: typeof Element }).Element
      .prototype;
    proto.getBoundingClientRect = function (this: Element) {
      const [w = 0, h = 0] = (this.getAttribute("data-box") ?? "0 0")
        .split(" ")
        .map(Number);
      return {
        width: w,
        height: h,
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: w,
        bottom: h,
        toJSON: () => ({}),
      } as DOMRect;
    };
    return doc;
  }

  it("measures the first component in a row of them, not the row", () => {
    // Button's Overview: a flex row of two buttons. The row failed the 90 %
    // test and the footer read "Specimen 848 x 44 px, Radius 0 px" for a
    // 193px rounded button.
    const doc = frame(`
      <div class="flex gap-3" data-box="848 44">
        <button data-slot="button" data-box="193 44" style="border-radius: 10px">
          <span data-slot="button-label" data-box="120 20">Beitrag buchen</span>
        </button>
        <button data-slot="button" data-box="150 40" style="border-radius: 10px">Neue Ausgabe</button>
      </div>`);
    const m = measureFrame(doc)!;
    expect(m.subject).toBe('[data-slot="button"]');
    expect([m.width, m.height]).toEqual([193, 44]);
    expect(m.radius).toBe("10px");
    expect(m.hit).toBe(44);
    expect(m.instances).toBe(2);
  });

  it("measures a slotted composite as one component", () => {
    const doc = frame(`
      <div data-slot="filter-chips" class="flex" data-box="420 44" style="border-radius: 0px">
        <button data-slot="filter-chip" data-box="90 44">Alle</button>
        <button data-slot="filter-chip" data-box="90 44">Offen</button>
      </div>`);
    const m = measureFrame(doc)!;
    expect(m.subject).toBe('[data-slot="filter-chips"]');
    expect(m.width).toBe(420);
    expect(m.instances).toBe(1);
  });

  it("does not name a slotted part of a composite as the specimen", () => {
    // PageHeader: the back button is the first slotted element, deep inside.
    const doc = frame(`
      <header class="grid" data-box="892 120">
        <div class="flex" data-box="892 40">
          <a data-slot="button" href="#back" data-box="174 40">Zurück</a>
        </div>
        <h1 data-box="400 32">Mitglieder</h1>
      </header>`);
    const m = measureFrame(doc)!;
    expect(m.subject).toBe("header");
    expect(m.width).toBe(892);
    expect(m.instances).toBe(1);
  });

  it("measures the dialog inside an OverlayFrame, not the frame", () => {
    // Dialog and ConfirmDialog Overviews read "Radius 0 px" from the frame.
    const doc = frame(`
      <figure class="m-0 flex" data-box="1024 400">
        <figcaption data-box="200 16">Kund:in anlegen</figcaption>
        <div data-overlay-frame="still" class="relative" data-box="1024 380" style="border-radius: 0px">
          <div data-slot="dialog-overlay" data-box="1024 380"></div>
          <div data-slot="dialog-content" data-box="520 300" style="border-radius: 16px"></div>
        </div>
      </figure>`);
    const m = measureFrame(doc)!;
    expect(m.subject).toBe('[data-slot="dialog-content"]');
    expect([m.width, m.height]).toEqual([520, 300]);
    expect(m.radius).toBe("16px");
  });

  it("keeps the old rule when nothing carries a slot", () => {
    const doc = frame(`
      <div class="grid" data-box="600 200">
        <a href="#x" data-box="60 20">Link</a>
      </div>`);
    const m = measureFrame(doc)!;
    expect(m.subject).toBe("div");
    expect(m.width).toBe(600);
    expect(m.instances).toBe(1);
  });
});

describe("Stage specimen frame URL", () => {
  const globalsOf = (url: string) =>
    (new URL(url, "http://kit.test").searchParams.get("globals") ?? "").split(
      ";",
    );

  it("opens a specimen frame with the a11y addon in manual mode", () => {
    // The frame's own addon scan reaches no panel (the frame has no manager)
    // and doubled the axe work of every Stage. `!true` is Storybook's
    // URL form of the boolean; a bare `true` arrives as a string.
    expect(
      globalsOf(frameUrl("components-actions-button--states", "Dark")),
    ).toEqual(["theme:Dark", "a11y.manual:!true"]);
  });

  it("leaves the isolated story a reader opens as Storybook serves it", () => {
    expect(
      globalsOf(frameUrl("components-actions-button--states", "Light", false)),
    ).toEqual(["theme:Light"]);
  });
});
