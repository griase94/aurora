/**
 * PostcodeCity in happy-dom: attributes, the town that
 * arrives (and is announced once), ownership of the Ort, chips and the list,
 * the soft unknown, plain fields without data, the aborted lookup, the
 * pasted line and the one shared line. The derivation table itself is
 * pinned row by row in city-derivation.test.ts.
 */
import { afterEach, beforeEach, describe, expect, it, vi, beforeAll, afterAll } from "vitest";
import { cleanup, render, screen } from "@testing-library/svelte";
import { flushSync, tick } from "svelte";

const spoken = vi.hoisted(() => [] as string[]);
vi.mock("../../../a11y/announce", () => ({
  announce: (message: string) => {
    spoken.push(message);
  },
}));

import Harness from "./PostcodeCity.test.svelte";
import { fixtureResolver } from "./postcode-fixture.js";
import { chargeSourceOf } from "../button/index.js";
import type { ResolvePostcode } from "./resolver.js";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

// Svelte's crossfade in the line runs on Web Animations. happy-dom 21 ships
// real ones that take their full duration; the tests want each fade to end
// on the next task, so every file installs the same instant stand-in.
if (typeof Element !== "undefined") {
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    value() {
      const a = {
        onfinish: null as null | (() => void),
        currentTime: 0,
        finished: Promise.resolve(),
        cancel() {},
        finish() {},
        play() {},
        pause() {},
      };
      setTimeout(() => a.onfinish?.(), 0);
      return a;
    },
  });
}

const plz = () => document.getElementById("donor-postcode") as HTMLInputElement;
const ort = () => document.getElementById("donor-city") as HTMLInputElement;
/** The row's line: both cells (PLZ first, then Ort). */
const line = () =>
  document.querySelector("[data-slot=postcode-city] .pc-line-row") as HTMLElement;
/** A half's cell of the row's line (the FieldLine of that half). */
const cell = (half: "postcode" | "city") =>
  document.querySelector(
    `[data-smart-line][data-smart-for="donor-${half}"]`,
  ) as HTMLElement;
/** What a half's input is described by (its aria-describedby target). */
const described = (half: "postcode" | "city") =>
  (document.getElementById(`donor-line-${half}`)?.textContent ?? "")
    .replace(/\s+/g, " ")
    .trim();
const liveLine = () =>
  [...line().querySelectorAll(".smart-line-cell:not([inert])")]
    .map((c) => c.textContent)
    .join("");
const liveCell = (half: "postcode" | "city") =>
  [...cell(half).querySelectorAll(".smart-line-cell:not([inert])")]
    .map((c) => c.textContent)
    .join("");
const out = (id: string) => screen.getByTestId(id).textContent;
const chips = () =>
  [...line().querySelectorAll<HTMLButtonElement>("[data-smart-chip]")].map(
    (b) => b.textContent?.trim(),
  );

function typePlz(text: string) {
  const input = plz();
  input.focus();
  for (const c of text) {
    input.dispatchEvent(
      new InputEvent("beforeinput", {
        inputType: "insertText",
        data: c,
        cancelable: true,
      }),
    );
    flushSync();
  }
}

function backspacePlz() {
  plz().dispatchEvent(
    new InputEvent("beforeinput", {
      inputType: "deleteContentBackward",
      cancelable: true,
    }),
  );
  flushSync();
}

function pastePlz(text: string) {
  const input = plz();
  input.focus();
  input.dispatchEvent(
    new InputEvent("beforeinput", {
      inputType: "insertFromPaste",
      data: text,
      cancelable: true,
    }),
  );
  flushSync();
}

/** The person (or the browser's autofill) writes the Ort. */
function typeOrt(text: string) {
  const input = ort();
  input.focus();
  input.value = text;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  flushSync();
}

const settle = async () => {
  await tick();
  await new Promise((r) => setTimeout(r, 0));
  flushSync();
};

beforeEach(() => {
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  spoken.length = 0;
  document.body.innerHTML = "";
});

describe("PostcodeCity", () => {
  it("wires both inputs: names, autofill tokens with a section, keyboards, one shared line", () => {
    render(Harness, { props: { autocompleteSection: "billing" } });
    expect(plz().name).toBe("plz");
    expect(plz().getAttribute("autocomplete")).toBe("billing postal-code");
    expect(plz().getAttribute("inputmode")).toBe("numeric");
    expect(ort().name).toBe("ort");
    expect(ort().getAttribute("autocomplete")).toBe("billing address-level2");
    expect(ort().getAttribute("autocapitalize")).toBe("words");
    // Each half is described by its own cell of the row's line.
    expect(plz().getAttribute("aria-describedby")).toBe("donor-line-postcode");
    expect(ort().getAttribute("aria-describedby")).toBe("donor-line-city");
    expect(screen.getByLabelText("PLZ")).toBe(plz());
    expect(screen.getByLabelText("Ort")).toBe(ort());
  });

  it("one town: München arrives in the Ort, the line says where from, announced once", async () => {
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    typePlz("80331");
    await settle();
    expect(ort().value).toBe("München");
    expect(out("city")).toBe("München");
    expect(out("derived")).toBe("yes");
    expect(line().textContent).toContain("aus der PLZ");
    // The source line is text only, and sits under the Ort column.
    expect(chips()).toEqual([]);
    expect(cell("city").closest("[data-align]")?.getAttribute("data-align")).toBe(
      "city",
    );
    await new Promise((r) => setTimeout(r, 2100));
    expect(spoken.filter((t) => t === "Ort ergänzt: München.")).toHaveLength(1);
    // The fill is the confirmation: no „Passt." talking over it.
    expect(spoken).not.toContain("Passt.");
  });

  it("a derived Ort follows the PLZ; a hand-typed one is never overwritten", async () => {
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    typePlz("80331");
    await settle();
    backspacePlz();
    typePlz("5");
    await settle();
    // 80335 is not in the fixture: the stale derived „München" is cleared.
    expect(ort().value).toBe("");
    backspacePlz();
    backspacePlz();
    backspacePlz();
    backspacePlz();
    backspacePlz();
    typePlz("10115");
    await settle();
    expect(ort().value).toBe("Berlin");

    typeOrt("Potsdam");
    backspacePlz();
    typePlz("7");
    await settle();
    // 10117 is unknown: the person's Potsdam stays.
    expect(ort().value).toBe("Potsdam");
    expect(out("derived")).toBe("no");
  });

  it("a later PLZ offers its town under the person's Ort; the chip takes it", async () => {
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    typePlz("80331");
    await settle();
    typeOrt("München");
    for (let i = 0; i < 5; i++) backspacePlz();
    typePlz("10115");
    await settle();
    expect(ort().value).toBe("München");
    expect(line().textContent).toContain("Neue PLZ – Berlin übernehmen?");
    const chip = line().querySelector<HTMLButtonElement>("[data-smart-chip]")!;
    expect(chip.textContent?.trim()).toBe("Berlin");
    chip.click();
    flushSync();
    expect(ort().value).toBe("Berlin");
    expect(out("city")).toBe("Berlin");
  });

  it("an Ort typed first that does not fit is asked about gently, never changed", async () => {
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    typeOrt("Hamburg");
    ort().blur();
    typePlz("80331");
    await settle();
    expect(ort().value).toBe("Hamburg");
    // One row: the offer sentence with the town as a chip and a „no" beside it.
    expect(liveCell("city")).toContain("Meintest du");
    expect(chips()).toEqual(["München"]);
    expect(line().querySelector("[aria-label='Nein, passt so']")).not.toBeNull();
    expect(described("city")).toBe("Meintest du München?");
    // A question, not an error.
    expect(ort().getAttribute("aria-invalid")).toBe("false");
    expect(out("verdict")).toBe("valid");
  });

  it("several towns: chips after the Ort input in tab order, a tap fills the Ort", async () => {
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    typePlz("23730");
    await settle();
    expect(ort().value).toBe("");
    expect(chips()).toEqual([
      "Neustadt in Holstein",
      "Altenkrempe",
      "Schashagen",
      "Sierksdorf",
    ]);
    const group = line().querySelector("[role=group]")!;
    expect(group.getAttribute("aria-label")).toBe("Welcher Ort gehört dazu?");
    const first = line().querySelector<HTMLButtonElement>("[data-smart-chip]")!;
    expect(
      ort().compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    // The Ort is a combobox over the same towns.
    expect(ort().getAttribute("role")).toBe("combobox");
    line().querySelectorAll<HTMLButtonElement>("[data-smart-chip]")[2]!.click();
    flushSync();
    expect(ort().value).toBe("Schashagen");
    expect(out("derived")).toBe("yes");
  });

  it("many towns: three chips and „weitere …“, which opens the Ort's list", async () => {
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    typePlz("24594");
    await settle();
    expect(chips()).toEqual([
      "Hohenwestedt",
      "Grauel",
      "Heinkenborstel",
      "weitere …",
    ]);
    const more = [
      ...line().querySelectorAll<HTMLButtonElement>("[data-smart-chip]"),
    ].at(-1)!;
    more.click();
    flushSync();
    expect(ort().getAttribute("aria-expanded")).toBe("true");
    const list = document.getElementById(ort().getAttribute("aria-controls")!)!;
    expect(list.getAttribute("aria-label")).toBe("Orte zur PLZ 24594");
    expect(list.querySelectorAll("[role=option]")).toHaveLength(11);
    (list.querySelectorAll("[role=option]")[7] as HTMLElement).click();
    flushSync();
    expect(ort().value).toBe("Rade");
  });

  it("an unknown PLZ is a soft hint the moment the data answers (seen and heard together), never a block", async () => {
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    typePlz("99999");
    await settle();
    expect(out("verdict")).toBe("unusual");
    // No wait for a pause: it would move the page a second later.
    expect(spoken).toContain(
      "Die PLZ kennen wir (noch) nicht – trag den Ort ein.",
    );
    expect(cell("postcode").textContent).toContain(
      "Die PLZ kennen wir (noch) nicht – trag den Ort ein.",
    );
    typeOrt("Neuhausen");
    screen.getByRole("button", { name: "Weiter" }).click();
    flushSync();
    expect(out("submits")).toBe("1");
    expect(out("posted")).toBe("99999|Neuhausen");
  });

  it("no data for the country, or a failing lookup: two plain fields that say „Passt.“", async () => {
    render(Harness, {
      props: { resolvePostcode: fixtureResolver, country: "AT" as const },
    });
    typePlz("1010");
    await settle();
    expect(ort().value).toBe("Wien");
    cleanup();
    document.body.innerHTML = "";
    spoken.length = 0;

    const offline: ResolvePostcode = async () => {
      throw new Error("offline");
    };
    render(Harness, { props: { resolvePostcode: offline } });
    typePlz("80331");
    await settle();
    expect(ort().value).toBe("");
    expect(ort().getAttribute("role")).toBeNull();
    expect(chips()).toEqual([]);
    expect(out("verdict")).toBe("valid");
    expect(spoken).toContain("Passt.");
  });

  it("the lookup in flight is aborted when the person types on", async () => {
    const signals: AbortSignal[] = [];
    const slow: ResolvePostcode = (_c, _code, signal) =>
      new Promise((_ok, fail) => {
        signals.push(signal);
        signal.addEventListener("abort", () => fail(new Error("aborted")));
      });
    render(Harness, { props: { resolvePostcode: slow } });
    typePlz("80331");
    await settle();
    expect(signals).toHaveLength(1);
    expect(signals[0]!.aborted).toBe(false);
    backspacePlz();
    await settle();
    expect(signals[0]!.aborted).toBe(true);
    expect(ort().value).toBe("");
  });

  it("a pasted line splits into both halves; the town is the person's", async () => {
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    pastePlz("D-80331 München");
    await settle();
    expect(plz().value).toBe("80331");
    expect(ort().value).toBe("München");
    // The town is not repeated on the PLZ's line …
    expect(line().textContent).not.toContain("Ort ergänzt");
    // … it is said once, by the Ort's arrival.
    await new Promise((r) => setTimeout(r, 2100));
    expect(spoken.filter((t) => t === "Ort ergänzt: München.")).toHaveLength(1);
    expect(out("derived")).toBe("no");
  });

  it("a space after a complete PLZ moves on to the Ort", async () => {
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    typePlz("80331");
    await settle();
    const e = new KeyboardEvent("keydown", {
      key: " ",
      bubbles: true,
      cancelable: true,
    });
    plz().dispatchEvent(e);
    flushSync();
    expect(e.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(ort());
    expect(plz().value).toBe("80331");
  });

  it("a prefilled address is the person's: confirmed quietly, no flash, no announcement", async () => {
    const { container } = render(Harness, {
      props: {
        resolvePostcode: fixtureResolver,
        initialPostcode: "01067",
        initialCity: "Dresden",
      },
    });
    await settle();
    expect(plz().value).toBe("01067");
    expect(ort().value).toBe("Dresden");
    expect(container.querySelector("[data-flash]")).toBeNull();
    expect(spoken).toEqual([]);
    expect(line().textContent?.trim()).toBe("");
  });

  describe("`seededCheck` off: a stored pair", () => {
    const stored = (initialPostcode: string, initialCity: string) =>
      render(Harness, {
        props: { resolvePostcode: fixtureResolver, initialPostcode, initialCity, seededCheck: false },
      });
    /** The person clears the PLZ and types another one. */
    const retypePlz = (code: string) => {
      plz().focus();
      plz().setSelectionRange(5, 5);
      for (let i = 0; i < 5; i++) backspacePlz();
      expect(plz().value).toBe("");
      typePlz(code);
    };

    it("with an unknown PLZ says nothing until the PLZ is edited", async () => {
      stored("99999", "Neuhausen");
      await settle();
      expect(out("verdict")).toBe("unusual");
      expect(liveLine()).toBe("");
      expect(chargeSourceOf("donor")?.value).toBe(1);
      expect(spoken).toEqual([]);
      // The Ort is another matter: the PLZ still stands as it was handed in.
      typeOrt("Neuhausen am Rhein");
      await settle();
      expect(liveLine()).toBe("");
      retypePlz("99999");
      await settle();
      expect(cell("postcode").textContent).toContain("Die PLZ kennen wir (noch) nicht");
    });

    it("whose halves do not fit is not asked about until one of them is edited", async () => {
      stored("80331", "Hamburg");
      await settle();
      expect(liveLine()).toBe("");
      expect(chips()).toEqual([]);
      expect(chargeSourceOf("donor")?.value).toBe(1);
      typeOrt("Hamburg-Altona");
      ort().blur();
      await settle();
      expect(liveCell("city")).toContain("Meintest du");
      expect(chips()).toEqual(["München"]);
    });

    it("asks about the Ort when the PLZ beside it is edited", async () => {
      stored("23730", "Hamburg");
      await settle();
      expect(liveLine()).toBe("");
      retypePlz("80331");
      await settle();
      expect(chips()).toEqual(["München"]);
    });

    it("put back by the page after an edit is not read out as the person's", async () => {
      stored("80331", "München");
      await settle();
      retypePlz("23730");
      await settle();
      plz().blur();
      spoken.length = 0;
      screen.getByTestId("restore").click();
      await settle();
      await settle();
      expect(plz().value).toBe("80331");
      expect(ort().value).toBe("München");
      expect(liveLine()).toBe("");
      expect(spoken).toEqual([]);
    });

    it("without an Ort still gets its town", async () => {
      stored("80331", "");
      await settle();
      expect(ort().value).toBe("München");
    });
  });

  it("the data is warmed on the first focus of the PLZ, once", () => {
    const prepare = vi.fn();
    render(Harness, { props: { resolvePostcode: fixtureResolver, prepare } });
    plz().focus();
    plz().blur();
    plz().focus();
    expect(prepare).toHaveBeenCalledTimes(1);
  });

  it("required: an empty pair blocks the submit; each half's cell carries its own word", async () => {
    render(Harness, {
      props: { resolvePostcode: fixtureResolver, required: true },
    });
    screen.getByRole("button", { name: "Weiter" }).click();
    flushSync();
    await settle();
    expect(out("submits")).toBe("0");
    expect(cell("postcode").textContent).toContain("Das brauchen wir noch.");
    // The Ort says it under itself too: two red fields, two sentences, each
    // under its own half (one sentence for two red fields read as one).
    expect(cell("city").textContent).toContain("Das brauchen wir noch.");
    expect(
      cell("city").closest("[data-behind]"),
      "each half shows its own sentence",
    ).toBeNull();
    expect(ort().getAttribute("aria-invalid")).toBe("true");
    typePlz("80331");
    await settle();
    screen.getByRole("button", { name: "Weiter" }).click();
    flushSync();
    expect(out("submits")).toBe("1");
    expect(out("posted")).toBe("80331|München");
  });

  it("a server error on the Ort shows at once and steps back on the next edit", async () => {
    render(Harness, {
      props: { errors: { city: "Den Ort kennen wir so nicht." } },
    });
    expect(line().textContent).toContain("Den Ort kennen wir so nicht.");
    expect(ort().getAttribute("aria-invalid")).toBe("true");
    typeOrt("Rade");
    await settle();
    // Let the outgoing voice finish its fade.
    await new Promise((r) => setTimeout(r, 400));
    flushSync();
    // The outgoing voice may still be fading out (inert) beside the new one.
    expect(liveLine()).not.toContain("Den Ort kennen wir so nicht.");
    expect(ort().getAttribute("aria-invalid")).toBe("false");
  });

  it("a short PLZ and an empty Ort on submit: both reasons are there, each where its input points", async () => {
    render(Harness, {
      props: { resolvePostcode: fixtureResolver, required: true },
    });
    typePlz("803");
    ort().focus();
    screen.getByRole("button", { name: "Weiter" }).click();
    flushSync();
    await settle();
    expect(cell("postcode").textContent).toContain("Noch 2 Ziffern");
    expect(cell("city").textContent).toContain("Das brauchen wir noch.");
    expect(cell("city").textContent).not.toContain("Ziffern");
    expect(line().hasAttribute("data-stacked")).toBe(true);
    expect(cell("city").closest("[data-behind]")).toBeNull();
  });

  it("a PLZ refusal yields once the person is in the Ort", async () => {
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    typePlz("8a");
    expect(cell("postcode").textContent).toContain("nur Ziffern");
    ort().focus();
    plz().dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    flushSync();
    await settle();
    expect(liveCell("postcode")).not.toContain("nur Ziffern");
  });

  it("race: the town answers after the person tabbed into the Ort; their typing is never appended", async () => {
    let answer: (towns: string[]) => void = () => {};
    const slow: ResolvePostcode = () => new Promise((ok) => (answer = ok));
    render(Harness, { props: { resolvePostcode: slow } });
    typePlz("80331");
    ort().focus();
    flushSync();
    answer(["München"]);
    await settle();
    // Nothing written under the caret: the town waits as a chip.
    expect(ort().value).toBe("");
    expect(chips()).toEqual(["München"]);
    typeOrt("München");
    await settle();
    expect(ort().value).toBe("München");
    expect(out("city")).toBe("München");
  });

  it("race: left empty, the Ort is filled on leave", async () => {
    let answer: (towns: string[]) => void = () => {};
    const slow: ResolvePostcode = () => new Promise((ok) => (answer = ok));
    render(Harness, { props: { resolvePostcode: slow } });
    typePlz("80331");
    ort().focus();
    flushSync();
    answer(["München"]);
    await settle();
    ort().blur();
    flushSync();
    expect(ort().value).toBe("München");
    expect(out("derived")).toBe("yes");
  });

  it("race: space after a cached PLZ selects the town we wrote, so typing replaces it", async () => {
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    typePlz("80331");
    await settle();
    backspacePlz();
    typePlz("1");
    flushSync();
    expect(ort().value).toBe("München");
    plz().dispatchEvent(
      new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true }),
    );
    flushSync();
    expect(document.activeElement).toBe(ort());
    expect([ort().selectionStart, ort().selectionEnd]).toEqual([0, 7]);
  });

  it("Cmd/Ctrl+Z in the Ort takes back the town we wrote", async () => {
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    typePlz("80331");
    await settle();
    ort().focus();
    const z = new KeyboardEvent("keydown", {
      key: "z",
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    ort().dispatchEvent(z);
    flushSync();
    expect(z.defaultPrevented).toBe(true);
    expect(ort().value).toBe("");
  });

  it("a pasted town takes the data's spelling; a typed one is offered it quietly", async () => {
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    pastePlz("80331 MÜNCHEN");
    await settle();
    expect(ort().value).toBe("München");
    cleanup();
    document.body.innerHTML = "";
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    typeOrt("muenchen");
    ort().blur();
    typePlz("80331");
    await settle();
    expect(ort().value).toBe("muenchen");
    expect(liveCell("city")).toContain("München übernehmen?");
  });

  it("paste never shifts digits: an O for a 0 is read and said; another country's code fills nothing", async () => {
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    pastePlz("8O331");
    await settle();
    expect(plz().value).toBe("80331");
    expect(cell("postcode").textContent).toContain("Aus „O“ haben wir eine 0 gemacht.");
    // The note takes the row for its moment; the Ort's source waits behind
    // it instead of stacking a second row that a timer would take away.
    expect(line().hasAttribute("data-stacked")).toBe(false);
    cleanup();
    document.body.innerHTML = "";
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    pastePlz("A-1010 Wien");
    await settle();
    expect(plz().value).toBe("");
    expect(ort().value).toBe("");
    expect(cell("postcode").textContent).toContain("Das ist eine PLZ aus Österreich.");
  });

  it("a resolver that arrives late (its chunk loaded) looks up the code already there", async () => {
    const { rerender } = render(Harness, { props: {} });
    typePlz("80331");
    await settle();
    expect(ort().value).toBe("");
    await rerender({ resolvePostcode: fixtureResolver });
    await settle();
    expect(ort().value).toBe("München");
  });

  it("enterkeyhint can be set per half", () => {
    render(Harness, { props: { enterkeyhint: { city: "done" } } });
    expect(plz().getAttribute("enterkeyhint")).toBe("next");
    expect(ort().getAttribute("enterkeyhint")).toBe("done");
  });

  it("a refused paste over a PLZ keeps it, the town too, and stays readable after a Tab", async () => {
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    typePlz("80331");
    await settle();
    for (const text of ["A-1010 Wien", "PLZ", "8X331", "803319"]) {
      plz().setSelectionRange(0, 5);
      pastePlz(text);
      await settle();
      expect(plz().value, text).toBe("80331");
      expect(ort().value, text).toBe("München");
    }
    plz().setSelectionRange(0, 5);
    pastePlz("A-1010 Wien");
    expect(liveCell("postcode")).toContain("Das ist eine PLZ aus Österreich.");
    ort().focus();
    plz().dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    flushSync();
    // The Ort only says „aus der PLZ": the refusal keeps its moment.
    expect(liveCell("postcode")).toContain("Das ist eine PLZ aus Österreich.");
  });

  it("hints never hide the other half's voice; they show while both are silent", async () => {
    render(Harness, {
      props: {
        resolvePostcode: fixtureResolver,
        hints: { postcode: "Wie auf dem Briefkasten.", city: "Ohne Ortsteil." },
      },
    });
    expect(liveCell("postcode")).toContain("Wie auf dem Briefkasten. Ohne Ortsteil.");
    expect(ort().getAttribute("aria-describedby")).toBe("donor-line-city");
    expect(cell("city").textContent).toContain("Ohne Ortsteil.");
    typePlz("23730");
    await settle();
    expect(chips()).toEqual([
      "Neustadt in Holstein",
      "Altenkrempe",
      "Schashagen",
      "Sierksdorf",
    ]);
    expect(cell("city").closest("[data-behind]")).toBeNull();
    expect(liveCell("postcode")).not.toContain("Briefkasten");
  });

  it("a hint of one half keeps its gap while the other half speaks", async () => {
    const { container } = render(Harness, {
      props: {
        resolvePostcode: fixtureResolver,
        hints: { postcode: "Wie auf dem Briefkasten." },
      },
    });
    const kept = () =>
      [...container.querySelectorAll("[data-smart-line]")].map((line) =>
        line.hasAttribute("data-hint"),
      );
    expect(kept()).toEqual([true, true]);
    typePlz("80331");
    await settle();
    expect(liveCell("postcode")).not.toContain("Briefkasten");
    expect(kept()).toEqual([true, true]);
  });

  it("an unknown PLZ beside a filled Ort asks only for a look at the code", async () => {
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    typeOrt("Neuhausen");
    ort().blur();
    typePlz("99999");
    await settle();
    expect(cell("postcode").textContent).toContain("Die PLZ kennen wir (noch) nicht – prüf sie kurz.");
    expect(spoken).toContain("Die PLZ kennen wir (noch) nicht – prüf sie kurz.");
  });

  it("a pasted town is announced as it was written, and the lookup adds no „Passt.“", async () => {
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    pastePlz("80331 MÜNCHEN");
    await settle();
    expect(ort().value).toBe("München");
    await new Promise((r) => setTimeout(r, 2100));
    expect(spoken).toContain("Ort ergänzt: München.");
    expect(spoken).not.toContain("Ort ergänzt: MÜNCHEN.");
    spoken.length = 0;
    plz().setSelectionRange(0, 5);
    pastePlz("10115 Berlin");
    await settle();
    await new Promise((r) => setTimeout(r, 2100));
    expect(ort().value).toBe("Berlin");
    expect(spoken).toContain("Ort ergänzt: Berlin.");
    expect(spoken).not.toContain("Passt.");
  });

  it("undoing a pasted line in the PLZ takes back both halves", async () => {
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    pastePlz("80331 München");
    await settle();
    expect(ort().value).toBe("München");
    plz().dispatchEvent(
      new KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true, cancelable: true }),
    );
    flushSync();
    await settle();
    expect(plz().value).toBe("");
    expect(ort().value).toBe("");
  });

  it("the suggestion chip is named by its town; the Ort's description reads the sentence once", async () => {
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    typeOrt("MÜNCHEN");
    ort().blur();
    typePlz("80331");
    await settle();
    const chip = cell("city").querySelector<HTMLButtonElement>("[data-smart-chip]")!;
    expect(chip.getAttribute("aria-label")).toBe("München");
    expect(liveCell("city").replace(/\s+/g, " ").trim()).toBe("München übernehmen?");
    await new Promise((r) => setTimeout(r, 50));
    expect(described("city")).not.toMatch(/übernehmen\s+übernehmen/);
    expect(described("city")).toContain("München");
  });

  it("an empty required Ort is not invalid before anybody tried", () => {
    render(Harness, { props: { required: true } });
    expect(ort().getAttribute("aria-invalid")).toBe("false");
  });

  it("autofill writing both halves at once makes the Ort the person's for that code (no „Neue PLZ“)", async () => {
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    const fill = (plzValue: string, ortValue: string) => {
      plz().value = plzValue;
      plz().dispatchEvent(new Event("input", { bubbles: true }));
      ort().value = ortValue;
      ort().dispatchEvent(new Event("input", { bubbles: true }));
      flushSync();
    };
    fill("23730", "Sierksdorf");
    await settle();
    fill("80331", "Hamburg");
    await settle();
    expect(ort().value).toBe("Hamburg");
    expect(liveCell("city")).not.toContain("Neue PLZ");
    expect(liveCell("city")).toContain("Meintest du");
  });

  it("a restored Ort (Back, no events) is the person's: never overwritten by the lookup", async () => {
    let answer: (towns: string[]) => void = () => {};
    const slow: ResolvePostcode = () => new Promise((ok) => (answer = ok));
    render(Harness, { props: { resolvePostcode: slow } });
    typePlz("80331");
    // The browser puts the person's Ort back without an input event.
    ort().value = "München-Altstadt";
    answer(["München"]);
    await settle();
    expect(ort().value).toBe("München-Altstadt");
    expect(out("derived")).toBe("no");
    expect(liveCell("city")).not.toContain("aus der PLZ");
  });

  it("the pair's charge is honest: half for the PLZ, the rest for the Ort", async () => {
    const charge = () => chargeSourceOf("donor")?.value;
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    expect(charge()).toBe(0);
    typePlz("803");
    await settle();
    expect(charge()).toBeCloseTo(0.3);
    typePlz("31");
    await settle();
    expect(ort().value).toBe("München");
    expect(charge()).toBe(1);
    // The PLZ's own id reads the same rule.
    expect(chargeSourceOf("donor-postcode")?.value).toBe(1);
    for (let i = 0; i < 5; i++) backspacePlz();
    typePlz("23730");
    await settle();
    expect(ort().value).toBe("");
    expect(charge()).toBe(0.75);
    for (let i = 0; i < 5; i++) backspacePlz();
    typePlz("99999");
    await settle();
    expect(charge()).toBe(0.5);
    typeOrt("Irgendwo");
    await settle();
    expect(charge()).toBe(1);
  });

  it("a pasted town the data does not confirm is not announced as filled", async () => {
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    pastePlz("23730 Lübeck");
    await settle();
    await new Promise((r) => setTimeout(r, 2100));
    expect(ort().value).toBe("Lübeck");
    expect(spoken).not.toContain("Ort ergänzt: Lübeck.");
    expect(spoken.some((t) => t.startsWith("Meintest du"))).toBe(true);
  });

  it("„Nein, passt so“ ends the offer, the Ort posts as typed, and an edit brings the offer back", async () => {
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    typeOrt("Westerland");
    ort().blur();
    typePlz("80331");
    await settle();
    expect(liveCell("city")).toContain("Meintest du");
    const no = line().querySelector<HTMLButtonElement>("[aria-label='Nein, passt so']")!;
    no.click();
    flushSync();
    expect(liveCell("city")).not.toContain("Meintest du");
    expect(ort().value).toBe("Westerland");
    expect(out("verdict")).toBe("valid");
    typeOrt("Westerlandx");
    ort().blur();
    await settle();
    expect(liveCell("city")).toContain("Meintest du");
  });

  it("a keyboard „Nein, passt so“ returns focus to the Ort and says what stays", async () => {
    for (const [town, code] of [["Hamburg", "80331"], ["Pelzerhaken", "23730"]] as const) {
      const { unmount } = render(Harness, { props: { resolvePostcode: fixtureResolver } });
      typeOrt(town);
      ort().blur();
      typePlz(code);
      await settle();
      const no = line().querySelector<HTMLButtonElement>("[aria-label='Nein, passt so']")!;
      no.focus();
      spoken.length = 0;
      no.click();
      flushSync();
      await settle();
      expect(document.activeElement).toBe(ort());
      // The announce gate spaces utterances 2 s apart.
      await new Promise((r) => setTimeout(r, 2200));
      expect(spoken.join(" ")).toContain(`Ort bleibt: ${town}.`);
      unmount();
    }
  });

  it("every open question under the person's Ort charges .75; waving the offer away makes it 1", async () => {
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    typeOrt("Hamburg");
    ort().blur();
    typePlz("80331");
    await settle();
    expect(chargeSourceOf("donor")?.value).toBe(0.75);
    line().querySelector<HTMLButtonElement>("[aria-label='Nein, passt so']")!.click();
    flushSync();
    expect(chargeSourceOf("donor")?.value).toBe(1);
  });

  it("several towns under an Ort the data does not list: „Nein, passt so“ answers it, and the charge fills", async () => {
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    typeOrt("Pelzerhaken");
    ort().blur();
    typePlz("23730");
    await settle();
    expect(liveCell("city")).toContain("Meintest du");
    expect(chips().length).toBeGreaterThan(1);
    const no = line().querySelector<HTMLButtonElement>("[aria-label='Nein, passt so']");
    expect(no).not.toBeNull();
    expect(chargeSourceOf("donor")?.value).toBe(0.75);
    no!.click();
    flushSync();
    expect(liveCell("city")).not.toContain("Meintest du");
    expect(ort().value).toBe("Pelzerhaken");
    expect(chargeSourceOf("donor")?.value).toBe(1);
  });

  it("the „weitere …“ chip's name starts with its visible word (Label in Name)", async () => {
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    typePlz("24594");
    await settle();
    const more = [...line().querySelectorAll<HTMLButtonElement>("[data-smart-chip]")].at(-1)!;
    expect(more.textContent?.trim()).toBe("weitere …");
    expect(more.getAttribute("aria-label")).toMatch(/^weitere \d+ Orte zeigen$/);
  });

  it("a PLZ refusal the person moved past stays gone, also after undo in the Ort", async () => {
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    typePlz("803317");
    await settle();
    expect(liveCell("postcode")).toContain("5 Ziffern");
    ort().focus();
    const z = (shift = false) =>
      ort().dispatchEvent(
        new KeyboardEvent("keydown", { key: "z", ctrlKey: true, shiftKey: shift, bubbles: true, cancelable: true }),
      );
    typeOrt("Münch");
    await settle();
    expect(liveCell("postcode")).not.toContain("5 Ziffern");
    // The Ort falls silent again (the whole town typed, or an undo brings it
    // back): the refusal must not come back with it.
    typeOrt("München");
    await settle();
    expect(liveCell("city")).toBe("");
    expect(liveCell("postcode")).not.toContain("5 Ziffern");
    z();
    flushSync();
  });

  it("Cmd/Ctrl+Shift+Z puts back a fill that was undone", async () => {
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    typePlz("80331");
    await settle();
    ort().focus();
    const key = (shift: boolean) =>
      ort().dispatchEvent(
        new KeyboardEvent("keydown", { key: "z", ctrlKey: true, shiftKey: shift, bubbles: true, cancelable: true }),
      );
    key(false);
    flushSync();
    expect(ort().value).toBe("");
    key(true);
    flushSync();
    expect(ort().value).toBe("München");
    expect(out("derived")).toBe("yes");
  });

  it("the PLZ's first undo after a chip pick takes back the town (onhistory)", async () => {
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    typePlz("23730");
    await settle();
    plz().focus();
    line().querySelector<HTMLButtonElement>("[data-smart-chip]")!.click();
    flushSync();
    expect(ort().value).not.toBe("");
    plz().focus();
    plz().dispatchEvent(
      new InputEvent("beforeinput", { inputType: "historyUndo", bubbles: true, cancelable: true }),
    );
    flushSync();
    await settle();
    expect(ort().value).toBe("");
  });
});

describe("Round 9: impossible starts and a country switch", () => {
  beforeEach(() => {
    cleanup();
    document.body.innerHTML = "";
    spoken.length = 0;
  });

  it("a first 0 in AT is refused at the keystroke, with its own line", async () => {
    render(Harness, {
      props: { resolvePostcode: fixtureResolver, country: "AT" as const },
    });
    typePlz("0");
    await settle();
    expect(plz().value).toBe("");
    expect(described("postcode")).toContain(
      "Österreichische PLZ fangen nicht mit 0 an.",
    );
  });

  it("a pasted 00123 is a shown problem that blocks the submit", async () => {
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    pastePlz("00123");
    await settle();
    expect(out("verdict")).not.toBe("valid");
    plz().blur();
    flushSync();
    await settle();
    screen.getByRole("button", { name: "Weiter" }).click();
    flushSync();
    expect(out("submits")).toBe("0");
    expect(plz().getAttribute("aria-invalid")).toBe("true");
    expect(described("postcode")).toContain("Deutsche PLZ fangen nicht mit 00 an.");
    expect(described("postcode")).not.toContain("kennen wir");
  });

  it("DE 01067 (Dresden) still posts", async () => {
    render(Harness, { props: { resolvePostcode: fixtureResolver } });
    typePlz("01067");
    await settle();
    expect(plz().value).toBe("01067");
    expect(plz().getAttribute("aria-invalid")).not.toBe("true");
  });

  it("a country switch that cannot keep the code says so and takes the derived Ort with it", async () => {
    const { rerender } = render(Harness, {
      props: { resolvePostcode: fixtureResolver },
    });
    typePlz("80331");
    await settle();
    expect(ort().value).toBe("München");
    await rerender({ country: "AT" });
    flushSync();
    await settle();
    expect(plz().value).toBe("");
    expect(ort().value).toBe("");
    expect(
      described("postcode") + " " + spoken.join(" "),
    ).toContain("PLZ für Österreich neu eintragen.");
  });

  it("a typed Ort stays, and digits that still fit are kept", async () => {
    const { rerender } = render(Harness, {
      props: { resolvePostcode: fixtureResolver, initialCity: "Wien" },
    });
    typePlz("80331");
    await settle();
    await rerender({ country: "AT" });
    flushSync();
    await settle();
    expect(plz().value).toBe("");
    expect(ort().value).toBe("Wien");
    cleanup();
    document.body.innerHTML = "";
    const again = render(Harness, { props: { resolvePostcode: fixtureResolver } });
    typePlz("123");
    await again.rerender({ country: "AT" });
    flushSync();
    await settle();
    expect(plz().value).toBe("123");
  });
});
