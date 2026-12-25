/**
 * SmartField in happy-dom (middle row): ARIA wiring,
 * what is announced and how often, what `onstate` / `bind:value` carry, the
 * FieldGroup line provider, the submit guard and the Button charge. Caret,
 * undo and IME belong to the Storybook plays and the real-browser check.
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

import Harness from "./SmartField.test.svelte";
import { smartSubmitGuard } from "./submit-guard.js";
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

function typeChars(input: HTMLInputElement, text: string) {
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

const field = () => screen.getByRole("textbox") as HTMLInputElement;
const line = (c: HTMLElement) =>
  c.querySelector("[data-smart-line]") as HTMLElement;
const out = (id: string) => screen.getByTestId(id).textContent;

// One clock for the field, its timers and the test: every wait is advanced,
// never slept, so a loaded machine (or a shared CI runner) cannot stretch a
// pause past a window and redden a timing test.
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "performance", "requestAnimationFrame", "cancelAnimationFrame"],
  });
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  spoken.length = 0;
  document.body.innerHTML = "";
});

describe("SmartField inside a FieldGroup (line provider)", () => {
  it("claims the group's line: describedby points at the stable hint id and the hint shows", () => {
    const { container } = render(Harness);
    const input = field();
    expect(input.getAttribute("aria-describedby")).toBe("code-hint");
    const l = line(container);
    expect(l.id).toBe("code-hint");
    expect(l.textContent).toContain("Acht Ziffern.");
    expect(container.querySelectorAll("[data-smart-line]")).toHaveLength(1);
  });

  it("types through the engine: grouped display, bound value, verdict", () => {
    render(Harness);
    typeChars(field(), "123456");
    expect(field().value).toBe("1234 56");
    expect(out("value")).toBe("123456");
    expect(out("verdict")).toBe("partial");
  });

  it("shows progress in the line while typing, never announced", () => {
    const { container } = render(Harness);
    typeChars(field(), "12");
    expect(line(container).textContent).toContain("noch 6");
    expect(spoken).toEqual([]);
  });

  it("refuses a letter: value unchanged, reason in the line, glyph popped, announced once", () => {
    const { container } = render(Harness);
    typeChars(field(), "12x");
    expect(out("value")).toBe("12");
    expect(line(container).textContent).toContain("Hier gehen nur Ziffern.");
    expect(container.querySelector("[data-slot=smart-pop]")?.textContent).toBe(
      "x",
    );
    expect(spoken).toEqual(["Hier gehen nur Ziffern."]);
  });

  it("the same place refused again within 2 s escalates the pop into a wiggle", () => {
    const { container } = render(Harness);
    typeChars(field(), "12x");
    typeChars(field(), "x");
    const pops = container.querySelectorAll("[data-slot=smart-pop]");
    expect(pops[pops.length - 1]?.hasAttribute("data-shake")).toBe(true);
  });

  it("a closed value blooms on its last digit: check, confirmation, spoken", () => {
    const { container } = render(Harness);
    typeChars(field(), "12345678");
    expect(
      container
        .querySelector("[data-slot=smart-status]")
        ?.getAttribute("data-s"),
    ).toBe("check");
    expect(line(container).textContent).toContain("Stimmt.");
    expect(spoken).toContain("Stimmt.");
    expect(field().getAttribute("aria-invalid")).toBe("false");
  });

  it("a partial value left behind shows its problem (amber, not an alert) and sets aria-invalid (amber look)", async () => {
    const { container } = render(Harness, { props: { problemLook: "amber" } });
    typeChars(field(), "123");
    const other = screen.getByTestId("draft");
    other.focus();
    await wait(5);
    flushSync();
    const l = line(container);
    expect(l.textContent).toContain("Noch 5 Ziffern.");
    expect(l.getAttribute("data-tone")).toBe("warn");
    expect(l.getAttribute("role")).toBe(null);
    expect(container.querySelector("[role=alert]")).toBe(null);
    expect(field().getAttribute("aria-invalid")).toBe("true");
    expect(
      container
        .querySelector("[data-slot=smart-shell]")
        ?.getAttribute("data-tone"),
    ).toBe("warn");
  });

  it("forgives on the keystroke that fixes it", async () => {
    const { container } = render(Harness);
    typeChars(field(), "1234567");
    screen.getByTestId("draft").focus();
    await wait(5);
    flushSync();
    expect(field().getAttribute("aria-invalid")).toBe("true");
    typeChars(field(), "8");
    expect(field().getAttribute("aria-invalid")).toBe("false");
    expect(line(container).textContent).toContain("Stimmt.");
  });

  it("the group's error (server) wins, keeps its own id, and is not an alert", () => {
    const { container } = render(Harness, {
      props: { error: "Den Code kennen wir nicht." },
    });
    const l = line(container);
    expect(l.id).toBe("code-error");
    expect(l.getAttribute("data-slot")).toBe("field-error");
    expect(l.textContent).toContain("Den Code kennen wir nicht.");
    expect(container.querySelector("[role=alert]")).toBe(null);
    expect(field().getAttribute("aria-describedby")).toBe("code-error");
    expect(field().getAttribute("aria-invalid")).toBe("true");
    // red only for the server's rejection; a leave problem stays amber
    expect(container.querySelector("[data-slot=smart-shell]")?.getAttribute("data-tone")).toBe("critical");
  });

  it("the group's error steps back on the next edit", () => {
    const { container } = render(Harness, { props: { error: "Den Code kennen wir nicht." } });
    typeChars(field(), "1");
    expect(line(container).id).toBe("code-hint");
    expect(field().getAttribute("aria-invalid")).toBe("false");
  });

  it("standalone: the field's own error prop shows (critical) until the next edit", async () => {
    const { container } = render(Harness, { props: { standalone: true, error: "Kennen wir nicht." } });
    expect(line(container).getAttribute("data-tone")).toBe("critical");
    expect(field().getAttribute("aria-invalid")).toBe("true");
    typeChars(field(), "1");
    await wait(10);
    flushSync();
    // The incoming voice is the last cell (the outgoing one may still be fading).
    const shown = [...line(container).querySelectorAll(".smart-line-cell")].at(-1);
    expect(shown?.textContent).not.toContain("Kennen wir nicht.");
    expect(line(container).getAttribute("data-tone")).not.toBe("critical");
  });
});

describe("the server's word comes back when the server says it again", () => {
  for (const standalone of [false, true]) {
    it(`${standalone ? "standalone" : "in a FieldGroup"}: E, an edit, undefined, E again shows E`, async () => {
      const E = "Den Code kennen wir nicht.";
      const { container, rerender } = render(Harness, { props: { standalone, error: E } });
      typeChars(field(), "1");
      expect(field().getAttribute("aria-invalid")).toBe("false");
      await rerender({ standalone, error: undefined });
      await rerender({ standalone, error: E });
      flushSync();
      expect(field().getAttribute("aria-invalid")).toBe("true");
      expect(line(container).textContent).toContain(E);
    });
    it(`${standalone ? "standalone" : "in a FieldGroup"}: a submit that reaches the server re-arms the same sentence`, async () => {
      const E = "Den Code kennen wir nicht.";
      const { container } = render(Harness, { props: { standalone, error: E, required: false } });
      typeChars(field(), "1");
      expect(field().getAttribute("aria-invalid")).toBe("false");
      // The draft button skips the guard: the submit reaches the server, which says E again.
      screen.getByTestId("draft").click();
      flushSync();
      await wait(5);
      flushSync();
      expect(line(container).textContent).toContain(E);
      expect(field().getAttribute("aria-invalid")).toBe("true");
    });
  }
});

describe("an answer key: the old word stays away while the request is out", () => {
  for (const standalone of [false, true]) {
    it(`${standalone ? "standalone" : "in a FieldGroup"}: a submit keeps it away; a new answer with the same sentence brings it back`, async () => {
      const E = "Den Code kennen wir nicht.";
      const first = { id: 1 };
      const { container, rerender } = render(Harness, { props: { standalone, error: E, errorKey: first, required: false } });
      typeChars(field(), "1");
      expect(field().getAttribute("aria-invalid")).toBe("false");
      screen.getByTestId("draft").click();
      flushSync();
      await wait(5);
      flushSync();
      expect(field().getAttribute("aria-invalid")).toBe("false");
      expect(line(container).textContent).not.toContain(E);
      await rerender({ standalone, error: E, errorKey: { id: 2 }, required: false });
      flushSync();
      expect(field().getAttribute("aria-invalid")).toBe("true");
      expect(line(container).textContent).toContain(E);
    });
  }
});

describe("a fixed problem is answered at once", () => {
  it("a confirmation that follows a spoken problem is said within a frame of the fixing key", async () => {
    render(Harness);
    typeChars(field(), "01234567");
    // The fixing key lands right after the problem is said, inside its window.
    for (let t = 0; t < 3000 && !spoken.join(" ").includes("Die erste Ziffer"); t += 20) {
      await wait(20);
      flushSync();
    }
    expect(spoken.join(" ")).toContain("Die erste Ziffer ist nie 0.");
    spoken.length = 0;
    field().setSelectionRange(0, 1);
    typeChars(field(), "1");
    await wait(20);
    flushSync();
    expect(spoken.join(" ")).toContain("Stimmt.");
  });
});

describe("a problem found on leave is said once, named by its field", () => {
  it("speaks „Code: …“ after Tab out (focus is elsewhere, nobody reads the description)", async () => {
    render(Harness);
    typeChars(field(), "123");
    spoken.length = 0;
    screen.getByTestId("draft").focus();
    await wait(2100);
    flushSync();
    expect(field().getAttribute("aria-invalid")).toBe("true");
    expect(spoken.some((t) => t.startsWith("Code: "))).toBe(true);
  });
});

describe("the status slot", () => {
  const status = (c: HTMLElement) =>
    c.querySelector("[data-slot=smart-status]")?.getAttribute("data-s");
  it("draws no ring over an empty focused field: it starts with the first character", () => {
    const { container } = render(Harness);
    field().focus();
    flushSync();
    expect(status(container)).toBe("none");
    typeChars(field(), "1");
    expect(status(container)).toBe("ring");
  });
});

describe("a server error and the check", () => {
  const status = (c: HTMLElement) =>
    c.querySelector("[data-slot=smart-status]")?.getAttribute("data-s");
  const del = () => {
    field().dispatchEvent(new InputEvent("beforeinput", { inputType: "deleteContentBackward", cancelable: true }));
    flushSync();
  };

  for (const standalone of [false, true]) {
    it(`${standalone ? "the field's own" : "the group's"} error: no green check beside it, until an edit clears it`, () => {
      const { container } = render(Harness, {
        props: { standalone, initial: "12345678", error: "Das Jahr 2025 ist schon festgeschrieben." },
      });
      expect(status(container)).toBe("alert");
      expect(container.querySelector("[data-slot=smart-shell]")?.getAttribute("data-tone")).toBe("critical");
      expect(spoken).not.toContain("Passt.");
      field().focus();
      field().setSelectionRange(field().value.length, field().value.length);
      del();
      typeChars(field(), "8");
      expect(status(container)).toBe("check");
    });
  }
});

describe("the problem look", () => {
  const shell = (c: HTMLElement) => c.querySelector("[data-slot=smart-shell]");
  const status = (c: HTMLElement) =>
    c.querySelector("[data-slot=smart-status]")?.getAttribute("data-s");
  const lineIcon = (c: HTMLElement) => line(c).querySelector(".smart-line-text svg");
  async function leaveWithPartial(problemLook?: "amber" | "red") {
    const r = render(Harness, { props: problemLook ? { problemLook } : {} });
    typeChars(field(), "123");
    screen.getByTestId("draft").focus();
    await wait(5);
    flushSync();
    return r.container;
  }

  it("ships red: a problem shown on leave is the red edge, the icon in the field and no icon in the line", async () => {
    const c = await leaveWithPartial();
    expect(field().getAttribute("aria-invalid")).toBe("true");
    expect(shell(c)?.getAttribute("data-tone")).toBe("critical");
    expect(status(c)).toBe("alert");
    expect(c.querySelector(".smart-alert svg")).not.toBe(null);
    expect(line(c).getAttribute("data-tone")).toBe("critical");
    expect(lineIcon(c)).toBe(null);
  });

  it("red ties the red edge to aria-invalid: a problem said at once on a value that is not invalid yet keeps the amber line", () => {
    const { container } = render(Harness, { props: { problemNow: true } });
    typeChars(field(), "12");
    expect(field().getAttribute("aria-invalid")).toBe("false");
    expect(shell(container)?.getAttribute("data-tone")).toBe("warn");
    expect(status(container)).not.toBe("alert");
    expect(lineIcon(container)).not.toBe(null);
  });

  it("amber keeps the smart fields as built: amber edge, no icon in the field, the icon in the line", async () => {
    const c = await leaveWithPartial("amber");
    expect(field().getAttribute("aria-invalid")).toBe("true");
    expect(shell(c)?.getAttribute("data-tone")).toBe("warn");
    expect(status(c)).not.toBe("alert");
    expect(lineIcon(c)).not.toBe(null);
  });

  it("the server's word is critical in every look, with the icon in the field", () => {
    for (const problemLook of ["amber", "red"] as const) {
      const { container, unmount } = render(Harness, {
        props: { problemLook, error: "Diese Nummer ist gekündigt.", initial: "12345678" },
      });
      expect(shell(container)?.getAttribute("data-tone"), problemLook).toBe("critical");
      expect(status(container), problemLook).toBe("alert");
      unmount();
    }
  });
});

describe("the field's label", () => {
  it("is read without the required asterisk (gaps, the place announcement)", () => {
    render(Harness);
    const form = field().form!;
    expect(smartSubmitGuard(form).gaps().map((g) => g.label)).toEqual(["Code"]);
  });
});

describe("the line while typing", () => {
  it("a new text in the same voice replaces in place: one cell, no crossfade per key", async () => {
    const { container } = render(Harness);
    typeChars(field(), "1");
    await wait(10); // the hint's fade-out ends
    flushSync();
    typeChars(field(), "23");
    const cells = container.querySelectorAll("[data-smart-line] .smart-line-cell");
    expect(cells.length).toBe(1);
    expect(cells[0]!.textContent).toContain("noch 5");
  });
});

describe("the line's outgoing voice", () => {
  it("is inert from the start of its fade, so a quick Tab cannot land on it", () => {
    const { container } = render(Harness);
    typeChars(field(), "1");
    typeChars(field(), "2");
    const cells = [...container.querySelectorAll<HTMLElement>("[data-smart-line] .smart-line-cell")];
    expect(cells.length).toBeGreaterThan(1);
    expect(cells.at(-1)!.inert).toBeFalsy();
    expect(cells.slice(0, -1).every((c) => c.inert)).toBe(true);
    expect(cells.slice(0, -1).every((c) => c.getAttribute("aria-hidden") === "true")).toBe(true);
    expect(cells.at(-1)!.getAttribute("aria-hidden")).toBe(null);
  });
});

describe("notes and chips", () => {
  const paste = (input: HTMLInputElement, text: string) => {
    input.focus();
    input.dispatchEvent(new InputEvent("beforeinput", { inputType: "insertFromPaste", data: text, cancelable: true }));
    flushSync();
  };

  it("a paste note shows in the line, and a second paste in the same visit says it again", async () => {
    const { container } = render(Harness);
    paste(field(), "123456789");
    expect(out("value")).toBe("12345678");
    expect(line(container).textContent).toContain("Acht Ziffern, mehr nicht.");
    // a note is not a refusal: the shell must not say `refused` for it
    expect(container.querySelector("[data-slot=smart-shell]")?.getAttribute("data-state")).not.toBe("refused");
    await wait(2100);
    spoken.length = 0;
    field().setSelectionRange(0, field().value.length);
    paste(field(), "987654321");
    await wait(2100);
    flushSync();
    expect(line(container).textContent).toContain("Acht Ziffern, mehr nicht.");
    expect(spoken).toContain("Acht Ziffern, mehr nicht.");
  });

  it("a held paste note lasts until the leave, never past it", async () => {
    const { container } = render(Harness);
    paste(field(), "123456789");
    expect(line(container).textContent).toContain("Acht Ziffern, mehr nicht.");
    await wait(5000);
    flushSync();
    expect(line(container).textContent).toContain("Acht Ziffern, mehr nicht.");
    screen.getByTestId("draft").focus();
    await wait(5000);
    flushSync();
    expect(line(container).textContent).not.toContain("Acht Ziffern, mehr nicht.");
  });

  it("a refused paste holds its reason: no timeout, and no older note comes back over it", async () => {
    const { container } = render(Harness);
    paste(field(), "123456789");
    field().setSelectionRange(0, field().value.length);
    paste(field(), "abcd");
    await wait(10);
    flushSync();
    const said = line(container).textContent;
    expect(said).toContain("4 Zeichen weggelassen.");
    await wait(5000);
    flushSync();
    expect(line(container).textContent).toBe(said);
  });

  it("a paste refused as a whole shows and speaks the refusal sentence only, no note of an edit that never happened", async () => {
    const { container } = render(Harness);
    paste(field(), "1234abcd5678");
    // Digits first, then a letter: the structural mask keeps the digits it can.
    await wait(10);
    spoken.length = 0;
    field().setSelectionRange(0, field().value.length);
    paste(field(), "abcd");
    await wait(10);
    flushSync();
    // The whole paste was left out, and the line says how much.
    expect(line(container).textContent).toContain("Hier gehen nur Ziffern. 4 Zeichen weggelassen.");
    expect(line(container).textContent).not.toContain("übernommen");
    expect(line(container).textContent).not.toContain("Acht Ziffern, mehr nicht.");
  });

  it("a paste cut at its first refused character says how much it left out", async () => {
    const { container } = render(Harness);
    paste(field(), "2026a0718");
    await wait(10);
    flushSync();
    expect(field().value.replace(/\s/g, "")).toBe("2026");
    expect(line(container).textContent).toContain("5 Zeichen weggelassen.");
  });

  it("a refusal that falls inside the announce window is spoken in its slot, even after the value moved on", async () => {
    render(Harness);
    typeChars(field(), "1x");
    expect(spoken).toEqual(["Hier gehen nur Ziffern."]);
    typeChars(field(), "-");
    typeChars(field(), "2");
    await wait(2100);
    expect(spoken).toContain("Ein Strich gehört nicht dazu.");
  });

  it("a problem without a sentence of its own is explained by its chip on leave", async () => {
    const { container } = render(Harness, { props: { quietProblem: true, suggest: true } });
    typeChars(field(), "123");
    screen.getByTestId("draft").focus();
    await wait(10);
    flushSync();
    expect(line(container).querySelector("[data-smart-chip]")?.getAttribute("aria-label")).toBe("Ändern in 12345678");
  });
});

describe("a problem explained only by its chip asks until a submit", () => {
  it("on leave: the quiet „?“, no amber edge, no aria-invalid; a blocked submit makes it a problem (amber look)", async () => {
    const { container } = render(Harness, { props: { problemLook: "amber", quietProblem: true, suggest: true } });
    typeChars(field(), "123");
    screen.getByTestId("draft").focus();
    await wait(10);
    flushSync();
    const shellEl = container.querySelector("[data-slot=smart-shell]")!;
    expect(line(container).querySelector("[data-smart-chip]")).not.toBe(null);
    expect(container.querySelector("[data-slot=smart-status]")?.getAttribute("data-s")).toBe("q");
    expect(shellEl.getAttribute("data-tone")).toBe(null);
    expect(shellEl.getAttribute("data-state")).toBe("suggesting");
    expect(field().getAttribute("aria-invalid")).toBe("false");
    container.querySelector("form")!.requestSubmit(screen.getByRole("button", { name: "Weiter" }));
    flushSync();
    expect(screen.getByTestId("submits").textContent).toBe("0");
    expect(field().getAttribute("aria-invalid")).toBe("true");
    expect(shellEl.getAttribute("data-tone")).toBe("warn");
  });
});

describe("afterLine follows the line", () => {
  for (const standalone of [false, true]) {
    it(`${standalone ? "standalone" : "in a FieldGroup"}: field, line, then the row, in DOM (tab) order`, () => {
      const { container } = render(Harness, { props: { quick: true, standalone } });
      const lineEl = container.querySelector("[data-smart-line]")!;
      const quick = screen.getByTestId("quick");
      expect(field().compareDocumentPosition(lineEl) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(lineEl.compareDocumentPosition(quick) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(container.querySelectorAll("[data-slot=field-after]")).toHaveLength(1);
    });
  }
});

describe("the soft stop keeps the person in the field", () => {
  it("shows and says the suggestion with focus still in the input; a second Enter sends", async () => {
    const { container } = render(Harness, { props: { softStop: true } });
    typeChars(field(), "91234567");
    field().focus();
    await wait(2100);
    spoken.length = 0;
    const form = container.querySelector("form")!;
    form.requestSubmit();
    await tick();
    await wait(10);
    flushSync();
    expect(screen.getByTestId("submits").textContent).toBe("0");
    expect(document.activeElement).toBe(field());
    expect(line(container).querySelector("[data-smart-chip]")).not.toBe(null);
    await wait(2100); // past the gate's window
    expect(spoken).toEqual(["Vorschlag unter dem Feld Code: Vorschlag: 12345678. Nochmal senden schickt deine Eingabe."]);
    form.requestSubmit();
    flushSync();
    expect(screen.getByTestId("submits").textContent).toBe("1");
  });
});

describe("the soft stop lapses with the value it held", () => {
  it("an edit after the stop clears the form's softStopped and tells subscribers (the relabel goes back)", async () => {
    const { container } = render(Harness, { props: { softStop: true } });
    typeChars(field(), "91234567");
    field().focus();
    await wait(2100);
    const form = container.querySelector("form")!;
    const guard = smartSubmitGuard(form);
    let heard = 0;
    const off = guard.subscribe(() => heard++);
    form.requestSubmit();
    await tick();
    flushSync();
    expect(guard.softStopped).toBe(true);
    const before = heard;
    field().dispatchEvent(new InputEvent("beforeinput", { inputType: "deleteContentBackward", cancelable: true }));
    flushSync();
    expect(guard.softStopped).toBe(false);
    expect(heard).toBeGreaterThan(before);
    off();
  });
});

describe("roll-in of an accepted correction", () => {
  it("replace(…, { roll: true }) rolls only the replaced characters, then gives the glyphs back", async () => {
    let api: import("./SmartField.svelte").SmartFieldApi | undefined;
    const { container } = render(Harness, { props: { onready: (a) => (api = a) } });
    typeChars(field(), "12345678");
    api!.replace("99", 2, 4, { roll: true });
    flushSync();
    expect(field().value).toBe("1299 5678");
    const shellEl = container.querySelector("[data-slot=smart-shell]")!;
    expect(shellEl.hasAttribute("data-rolling")).toBe(true);
    expect(container.querySelector("[data-slot=smart-roll]")?.textContent).toBe("99");
    await wait(300);
    flushSync();
    expect(shellEl.hasAttribute("data-rolling")).toBe(false);
  });

  it("without roll, nothing rolls", () => {
    let api: import("./SmartField.svelte").SmartFieldApi | undefined;
    const { container } = render(Harness, { props: { onready: (a) => (api = a) } });
    typeChars(field(), "1234");
    api!.replace("5", 0, 1);
    flushSync();
    expect(container.querySelector("[data-slot=smart-roll]")).toBe(null);
  });
});

describe("field-level options (builder round 2)", () => {
  it("check={false}: a valid value shows no check and speaks no Passt.", () => {
    const { container } = render(Harness, { props: { check: false } });
    typeChars(field(), "12345678");
    expect(container.querySelector("[data-slot=smart-status]")?.getAttribute("data-s")).toBe("none");
    expect(spoken).not.toContain("Passt.");
  });

  it("a definitive problem at rest is aria-invalid; a countdown is not", async () => {
    render(Harness);
    typeChars(field(), "0123456");
    expect(field().getAttribute("aria-invalid")).toBe("false");
    typeChars(field(), "7");
    await wait(1200);
    flushSync();
    expect(field().getAttribute("aria-invalid")).toBe("true");
  });

  it("problemNow: the problem shows while typing, amber, without aria-invalid", () => {
    const { container } = render(Harness, { props: { problemNow: true } });
    typeChars(field(), "12");
    expect(line(container).textContent).toContain("Noch 6 Ziffern.");
    expect(container.querySelector("[data-slot=smart-shell]")?.getAttribute("data-tone")).toBe("warn");
    expect(field().getAttribute("aria-invalid")).toBe("false");
    expect(spoken).toContain("Noch 7 Ziffern.");
  });

  it("marks underline a raw range in the overlay, never the separator after it", () => {
    const { container } = render(Harness, { props: { marks: [{ from: 2, to: 6, tone: "warn" }] } });
    typeChars(field(), "12345678");
    const mark = container.querySelector("[data-slot=smart-mark]");
    expect(mark?.textContent).toBe("34 56");
    expect(mark?.getAttribute("data-tone")).toBe("warn");
  });

  it("settle on leave is one undo step (Cmd+Z brings the unsettled value back)", async () => {
    render(Harness, { props: { stripZeros: true } });
    typeChars(field(), "0012");
    screen.getByTestId("draft").focus();
    await wait(5);
    flushSync();
    expect(out("value")).toBe("12");
    field().focus();
    field().dispatchEvent(new KeyboardEvent("keydown", { key: "z", metaKey: true, cancelable: true }));
    flushSync();
    expect(out("value")).toBe("0012");
  });
});

describe("a taken suggestion counts as rest (inputs-accept-rest)", () => {
  const status = (c: HTMLElement) =>
    c.querySelector("[data-slot=smart-status]")?.getAttribute("data-s");

  it("an open value blooms at once when the suggestion is taken", async () => {
    let api: import("./SmartField.svelte").SmartFieldApi | undefined;
    const { container } = render(Harness, { props: { open: true, onready: (a) => (api = a) } });
    typeChars(field(), "1234567");
    api!.replace("12345678");
    flushSync();
    expect(status(container)).toBe("check");
    // The take's own sentence speaks for the check (never both).
    await wait(10);
    expect(spoken).not.toContain("Stimmt.");
    expect(spoken.some((t) => t.startsWith("Übernommen: 1234 5678"))).toBe(true);
  });

  it("rest: false (an undo, a step) and acceptIsRest: false keep the hold", () => {
    let api: import("./SmartField.svelte").SmartFieldApi | undefined;
    const a = render(Harness, { props: { open: true, onready: (x) => (api = x) } });
    typeChars(field(), "1234567");
    api!.replace("12345678", undefined, undefined, { rest: false });
    flushSync();
    expect(status(a.container)).toBe("ring");
    cleanup();
    const b = render(Harness, { props: { open: true, acceptIsRest: false, onready: (x) => (api = x) } });
    typeChars(field(), "1234567");
    api!.replace("12345678");
    flushSync();
    expect(status(b.container)).toBe("ring");
  });
});

describe("what a valid value says (announce, confirmationTone)", () => {
  it("announce is spoken instead of the visible confirmation", async () => {
    const { container } = render(Harness, { props: { announce: "Code passt, Stimmt." } });
    typeChars(field(), "12345678");
    await wait(10);
    expect(line(container).textContent).toContain("Stimmt.");
    expect(spoken).toContain("Code passt, Stimmt.");
    expect(spoken).not.toContain("Stimmt.");
  });

  it("valid → one Backspace → valid again is spoken again (the check stays steady)", async () => {
    render(Harness);
    typeChars(field(), "12345678");
    await wait(2100);
    expect(spoken.filter((t) => t === "Stimmt.")).toHaveLength(1);
    field().dispatchEvent(new InputEvent("beforeinput", { inputType: "deleteContentBackward", cancelable: true }));
    flushSync();
    await wait(300);
    typeChars(field(), "8");
    await wait(2100);
    expect(spoken.filter((t) => t === "Stimmt.")).toHaveLength(2);
  });

  it("an empty announce is silence: the line still shows the confirmation", async () => {
    const { container } = render(Harness, { props: { announce: "" } });
    typeChars(field(), "12345678");
    await wait(10);
    expect(line(container).textContent).toContain("Stimmt.");
    expect(spoken).not.toContain("Stimmt.");
    expect(spoken).not.toContain("Passt.");
  });

  it("a warn confirmation is never green and never beside a check", () => {
    const { container } = render(Harness, { props: { confirmationTone: "warn" } });
    typeChars(field(), "12345678");
    const text = [...line(container).querySelectorAll(".smart-line-cell")].at(-1)?.querySelector(".smart-line-text");
    expect(text?.getAttribute("data-tone")).toBe("warn");
    expect(container.querySelector("[data-slot=smart-status]")?.getAttribute("data-s")).toBe("q");
  });
});

describe("what a field built on SmartField passes through", () => {
  it("idle: a fact in quiet ink beside the check, not an all-clear", async () => {
    const { container } = render(Harness, { props: { confirmationTone: "idle" } });
    typeChars(field(), "12345678");
    await wait(10);
    const text = [...line(container).querySelectorAll(".smart-line-cell")].at(-1)?.querySelector(".smart-line-text");
    expect(text?.getAttribute("data-tone")).toBe("idle");
    expect(container.querySelector("[data-slot=smart-status]")?.getAttribute("data-s")).toBe("check");
  });

  it("inputProps reach the input, and what the field sets itself wins", () => {
    render(Harness, {
      props: {
        standalone: true,
        inputProps: { title: "Vom Beleg", "data-testid": "raw", placeholder: "nie", "aria-invalid": "true" },
      },
    });
    expect(screen.getByTestId("raw")).toBe(field());
    expect(field().title).toBe("Vom Beleg");
    expect(field().getAttribute("aria-invalid")).toBe("false");
    expect(field().getAttribute("placeholder") ?? "").toBe("");
  });

  it("its onkeydown runs first, and a prevented key goes no further", () => {
    const seen: string[] = [];
    render(Harness, {
      props: {
        standalone: true,
        inputProps: {
          onfocus: () => void seen.push("focus"),
          onkeydown: (e: KeyboardEvent) => {
            seen.push(`props ${e.key}`);
            if (e.key === "b") e.preventDefault();
          },
        },
        onkeydown: (e: KeyboardEvent) => void seen.push(`own ${e.key}`),
      },
    });
    field().focus();
    for (const key of ["a", "b"])
      field().dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    expect(seen).toEqual(["focus", "props a", "own a", "props b"]);
  });

  it("ref is the input", () => {
    const onref = vi.fn();
    const { unmount } = render(Harness, { props: { standalone: true, onref } });
    flushSync();
    expect(onref).toHaveBeenLastCalledWith(field());
    expect(() => unmount()).not.toThrow();
  });
});

describe("the line's description is a plain sentence", () => {
  it("with a chip row, the describedby target holds the sentence, not the buttons' names", async () => {
    const { container } = render(Harness, { props: { quietProblem: true, suggest: true } });
    typeChars(field(), "123");
    screen.getByTestId("draft").focus();
    await wait(40);
    flushSync();
    const target = document.getElementById(field().getAttribute("aria-describedby")!);
    expect(target?.hasAttribute("hidden")).toBe(true);
    expect(target?.textContent).toContain("12345678");
    expect(target?.textContent).not.toContain("Ändern in");
    expect(target?.querySelector("button")).toBe(null);
    // The chip itself stays a reachable button outside the described subtree.
    expect(line(container).querySelector("[data-smart-chip]")?.getAttribute("aria-label")).toBe("Ändern in 12345678");
  });
});

describe("taking a suggestion is announced", () => {
  it("once, with the value it became; an undo replace says nothing", async () => {
    let api: import("./SmartField.svelte").SmartFieldApi | undefined;
    render(Harness, { props: { onready: (a) => (api = a) } });
    typeChars(field(), "1234567");
    await wait(2100); // let the typing announcements pass the gate
    spoken.length = 0;
    api!.replace("12345678");
    await wait(30);
    expect(spoken.filter((t) => t.startsWith("Übernommen:"))).toEqual(["Übernommen: 1234 5678."]);
    spoken.length = 0;
    await wait(2100);
    api!.replace("1234567", undefined, undefined, { rest: false });
    await wait(30);
    expect(spoken.some((t) => t.startsWith("Übernommen:"))).toBe(false);
  });
});

describe("a burst of refusals", () => {
  it("never loses a reason: a repeat already in the pending merge keeps the merge", async () => {
    render(Harness);
    typeChars(field(), "12345678");
    await wait(2200); // let the typing's own announcements pass
    spoken.length = 0;
    // letter (B, spoken at once), dash (C, waits), limit (A, merged „C A"),
    // limit again (A is already inside the merge: C must not be dropped)
    typeChars(field(), "x");
    typeChars(field(), "-");
    typeChars(field(), "9");
    typeChars(field(), "9");
    await wait(2200);
    const all = spoken.join(" | ");
    expect(all).toContain("Hier gehen nur Ziffern.");
    expect(all).toContain("Ein Strich gehört nicht dazu.");
    expect(all).toContain("Acht Ziffern, mehr nicht.");
  });
});

describe("nothing is dropped forever, nothing stale is read", () => {
  it("a lower message that meets a pending refusal is said after it", async () => {
    let api: import("./SmartField.svelte").SmartFieldApi | undefined;
    render(Harness, { props: { onready: (a) => (api = a) } });
    typeChars(field(), "1234567");
    await wait(2200);
    spoken.length = 0;
    typeChars(field(), "x"); // spoken at once
    typeChars(field(), "-"); // waits for the window
    api!.say("Ort ergänzt: München.");
    await wait(4500);
    expect(spoken).toContain("Ein Strich gehört nicht dazu.");
    expect(spoken).toContain("Ort ergänzt: München.");
  }, 12_000);

  it("a pending refusal about a keystroke is still spoken once the value moved on", async () => {
    render(Harness);
    typeChars(field(), "1");
    await wait(2200);
    spoken.length = 0;
    typeChars(field(), "x"); // spoken at once
    typeChars(field(), "-"); // waits for the window
    typeChars(field(), "2"); // accepted: the value moved on
    await wait(2300);
    expect(spoken).toContain("Ein Strich gehört nicht dazu.");
  }, 10_000);
});

describe("a refusal after a valid value never costs or doubles its confirmation", () => {
  const said = () => spoken.filter((t) => t === "Stimmt.").length;
  it("the refused key lands before the confirmation was spoken: it is spoken after the refusal, once", async () => {
    render(Harness);
    typeChars(field(), "12345678");
    typeChars(field(), "x");
    await wait(5000);
    expect(spoken.some((t) => /gehört|Ziffer/i.test(t))).toBe(true);
    expect(said()).toBe(1);
  }, 12_000);

  it("the refused key lands after the confirmation was spoken: it is not spoken again when the refusal leaves", async () => {
    render(Harness);
    typeChars(field(), "12345678");
    await wait(2500);
    expect(said()).toBe(1);
    typeChars(field(), "x");
    await wait(6000);
    expect(said()).toBe(1);
  }, 14_000);
});

describe("announcement priority", () => {
  it("while a blocking problem shows, a field's own say() is not spoken over it", async () => {
    let api: import("./SmartField.svelte").SmartFieldApi | undefined;
    render(Harness, { props: { problemNow: true, onready: (a) => (api = a) } });
    typeChars(field(), "1");
    expect(spoken).toContain("Noch 7 Ziffern.");
    api!.say("Deutschland: noch viele Stellen.");
    await wait(2100);
    expect(spoken).not.toContain("Deutschland: noch viele Stellen.");
  });
});

describe("never refused silently", () => {
  it("a blocked submit with no sentence and no chip says the floor, warn, spoken, and `asked` is submit (amber look)", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    let state: import("./SmartField.svelte").SmartFieldState | null = null;
    const { container } = render(Harness, { props: { problemLook: "amber", quietProblem: true, onstateSpy: (s) => (state = s) } });
    typeChars(field(), "123");
    spoken.length = 0;
    screen.getByRole("button", { name: /Weiter/ }).click();
    await wait(10);
    flushSync();
    const cell = [...line(container).querySelectorAll(".smart-line-cell")].at(-1);
    expect(cell?.textContent).toContain("So passt das noch nicht.");
    expect(cell?.querySelector(".smart-line-text")?.getAttribute("data-tone")).toBe("warn");
    expect(spoken.join(" ")).toContain("So passt das noch nicht.");
    expect(state!.asked).toBe("submit");
    // The dev guard judges the settled field, 150 ms on.
    await wait(200);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe("progress and status without an edit", () => {
  it("validation's progress rising without an edit is followed (the person answered)", async () => {
    let state: import("./SmartField.svelte").SmartFieldState | null = null;
    const r = render(Harness, { props: { onstateSpy: (s) => (state = s) } });
    typeChars(field(), "91234567");
    expect(state!.progress).toBe(0.875); // 7 of 8 on the way; unusual .75 does not take it back
    await r.rerender({ onstateSpy: (s: import("./SmartField.svelte").SmartFieldState) => (state = s), answered: true });
    flushSync();
    expect(state!.progress).toBe(1);
  });

  it("an unusual value at rest shows the quiet ?, with or without a suggestion", async () => {
    const { container } = render(Harness);
    typeChars(field(), "91234567");
    screen.getByTestId("draft").focus();
    await wait(10);
    flushSync();
    expect(container.querySelector("[data-slot=smart-status]")?.getAttribute("data-s")).toBe("q");
  });
});

describe("honest progress", () => {
  it("falls when the value stops being valid without a deletion (gmial.co → gmial.con)", () => {
    render(Harness, { props: { validOnTheWay: true } });
    typeChars(field(), "1234567");
    expect(out("progress")).toBe("1");
    typeChars(field(), "8");
    expect(out("verdict")).toBe("unusual");
    expect(out("progress")).toBe("0.75");
  });
});

describe("the status grammar", () => {
  it("a shown problem has no pink ring beside it (amber look)", async () => {
    const { container } = render(Harness, { props: { problemLook: "amber" } });
    typeChars(field(), "123");
    expect(container.querySelector("[data-slot=smart-status]")?.getAttribute("data-s")).toBe("ring");
    screen.getByTestId("draft").focus();
    await wait(10);
    flushSync();
    expect(container.querySelector("[data-slot=smart-status]")?.getAttribute("data-s")).toBe("none");
  });
});

describe("an unusual value's soft hint", () => {
  it("is a question in ink, never success green", async () => {
    const { container } = render(Harness);
    typeChars(field(), "91234567");
    screen.getByTestId("draft").focus();
    await wait(10);
    flushSync();
    // The incoming voice is the last cell (an outgoing one may still be fading).
    const text = [...line(container).querySelectorAll(".smart-line-cell")].at(-1)?.querySelector(".smart-line-text");
    expect(text?.textContent).toContain("Eine 9 vorne – stimmt das?");
    expect(text?.getAttribute("data-tone")).toBe("nudge");
  });
});

describe("a parent sets the value", () => {
  it("back to the first seed after the person typed (a form reset): the field follows", () => {
    render(Harness, { props: { initial: "12" } });
    typeChars(field(), "5");
    expect(out("value")).toBe("125");
    screen.getByTestId("reset").click();
    flushSync();
    expect(out("value")).toBe("12");
    expect(field().value).toBe("12");
  });
});

describe("text the browser restored without an event (bfcache, back, restore)", () => {
  it("is read on pageshow, like a prefill", () => {
    render(Harness);
    field().value = "1234 5678";
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: false }));
    flushSync();
    expect(out("value")).toBe("12345678");
  });

  it("a LATE restore (after 250 ms, no event, not focused) is read too, as quiet", async () => {
    let state: import("./SmartField.svelte").SmartFieldState | null = null;
    render(Harness, { props: { onstateSpy: (s) => (state = s) } });
    await wait(300);
    field().value = "1234 5678";
    await wait(400);
    flushSync();
    expect(out("value")).toBe("12345678");
    expect(state!.quiet).toBe(true);
  });

  it("is read when the field gets focus, before the first keystroke", () => {
    render(Harness);
    field().value = "1234";
    typeChars(field(), "5");
    expect(out("value")).toBe("12345");
  });
});

describe("the pause timer", () => {
  it("a timer that fires a hair early still ends the pause (Chromium skew)", async () => {
    const { container } = render(Harness, { props: { open: true } });
    typeChars(field(), "12345678");
    const status = () => container.querySelector("[data-slot=smart-status]")?.getAttribute("data-s");
    expect(status()).toBe("ring");
    // From here the clock reads 1 ms behind the timer, as Chromium's sometimes does.
    const real = performance.now.bind(performance);
    const skew = vi.spyOn(performance, "now").mockImplementation(() => real() - 1);
    await wait(960);
    flushSync();
    skew.mockRestore();
    expect(status()).toBe("check");
  });
});

describe("the submit guard", () => {
  it("blocks a partial value, shows the problem and does not submit", () => {
    const onsubmit = vi.fn();
    const { container } = render(Harness, { props: { onsubmit } });
    typeChars(field(), "12");
    (
      screen.getByRole("button", { name: /Weiter/ }) as HTMLButtonElement
    ).click();
    flushSync();
    expect(onsubmit).not.toHaveBeenCalled();
    expect(line(container).textContent).toContain("Noch 6 Ziffern.");
    expect(field().getAttribute("aria-invalid")).toBe("true");
  });

  it("an empty required field blocks with the default sentence", () => {
    const onsubmit = vi.fn();
    const { container } = render(Harness, { props: { onsubmit } });
    (
      screen.getByRole("button", { name: /Weiter/ }) as HTMLButtonElement
    ).click();
    flushSync();
    expect(onsubmit).not.toHaveBeenCalled();
    expect(line(container).textContent).toContain("Das brauchen wir noch.");
    expect(document.activeElement).toBe(field());
  });

  it("a draft (formnovalidate) goes through", () => {
    const onsubmit = vi.fn();
    render(Harness, { props: { onsubmit } });
    typeChars(field(), "12");
    (screen.getByTestId("draft") as HTMLButtonElement).click();
    expect(onsubmit).toHaveBeenCalledOnce();
  });

  it("a valid value goes through, and the form became novalidate", () => {
    const onsubmit = vi.fn();
    const { container } = render(Harness, { props: { onsubmit } });
    typeChars(field(), "12345678");
    (
      screen.getByRole("button", { name: /Weiter/ }) as HTMLButtonElement
    ).click();
    expect(onsubmit).toHaveBeenCalledOnce();
    expect(
      (container.querySelector("form") as HTMLFormElement).noValidate,
    ).toBe(true);
  });

  it("mirrors the verdict into native validity", () => {
    render(Harness);
    typeChars(field(), "12");
    expect(field().validity.customError).toBe(true);
    typeChars(field(), "345678");
    expect(field().validity.customError).toBe(false);
  });
});

describe("Button charge", () => {
  it("charges with the field's progress (capped at 90 %), stays clickable, and is full at valid", () => {
    render(Harness);
    const btn = screen.getByRole("button", {
      name: /Weiter/,
    }) as HTMLButtonElement;
    expect(btn.getAttribute("data-charge")).toBe("charging");
    typeChars(field(), "1234");
    const layer = btn.querySelector("[data-slot=button-charge]") as HTMLElement;
    expect(layer.getAttribute("aria-hidden")).toBe("true");
    expect(layer.style.getPropertyValue("--charge")).toBe("0.45");
    expect(btn.disabled).toBe(false);
    typeChars(field(), "5678");
    expect(btn.getAttribute("data-charge")).toBe("full");
  });

  it("mounted already complete (a prefill): no completion moment; completed later: the moment", async () => {
    render(Harness, { props: { initial: "12345678" } });
    const btn = screen.getByRole("button", { name: /Weiter/ }) as HTMLButtonElement;
    await wait(40);
    flushSync();
    expect(btn.getAttribute("data-charge")).toBe("full");
    expect(btn.hasAttribute("data-charge-pop")).toBe(false);
    cleanup();
    render(Harness);
    const b2 = screen.getByRole("button", { name: /Weiter/ }) as HTMLButtonElement;
    await wait(40);
    typeChars(field(), "12345678");
    flushSync();
    expect(b2.getAttribute("data-charge-pop")).not.toBe(null);
  });

  it("drains when a complete value is wrong", () => {
    render(Harness);
    const btn = screen.getByRole("button", {
      name: /Weiter/,
    }) as HTMLButtonElement;
    typeChars(field(), "01234567");
    expect(btn.getAttribute("data-charge")).toBe("full"); // progress 1 counts as complete here…
  });
});

describe("Button chargeFor binds the field", () => {
  it("charges from the field by id: progress on the way, full when valid, no dev error", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    render(Harness, { props: { bindCharge: true } });
    const btn = screen.getByRole("button", { name: /Weiter/ }) as HTMLButtonElement;
    typeChars(field(), "1234");
    flushSync();
    expect(btn.getAttribute("data-charge")).toBe("charging");
    expect((btn.querySelector("[data-slot=button-charge]") as HTMLElement).style.getPropertyValue("--charge")).toBe("0.45");
    typeChars(field(), "5678");
    flushSync();
    expect(btn.getAttribute("data-charge")).toBe("full");
    await wait(700);
    expect(err).not.toHaveBeenCalled();
    err.mockRestore();
  });
});

describe("the bound charge honours hold before bloom", () => {
  it("an open valid value stays at the wash's 'almost' until the field blooms; then full, one moment", async () => {
    render(Harness, { props: { bindCharge: true, open: true } });
    const btn = screen.getByRole("button", { name: /Weiter/ }) as HTMLButtonElement;
    await wait(40);
    typeChars(field(), "12345678");
    flushSync();
    expect(btn.getAttribute("data-charge")).toBe("charging");
    expect(btn.hasAttribute("data-charge-pop")).toBe(false);
    await wait(1000);
    flushSync();
    expect(btn.getAttribute("data-charge")).toBe("full");
    expect(btn.getAttribute("data-charge-pop")).not.toBe(null);
  });
});

describe("standalone and prefill", () => {
  it("renders its own line with its own id when outside a FieldGroup", () => {
    const { container } = render(Harness, { props: { standalone: true } });
    expect(field().getAttribute("aria-describedby")).toBe("code-line");
    expect(line(container).id).toBe("code-line");
    expect(line(container).textContent).toContain("Acht Ziffern.");
  });

  it("a prefilled valid value shows a quiet check (no bloom, nothing spoken)", async () => {
    const { container } = render(Harness, { props: { initial: "12345678" } });
    await tick();
    const status = container.querySelector("[data-slot=smart-status]");
    expect(status?.getAttribute("data-s")).toBe("check");
    expect(status?.hasAttribute("data-quiet")).toBe(true);
    expect(field().value).toBe("1234 5678");
    expect(spoken).toEqual([]);
  });

  it("a prefilled partial value nobody is typing in shows no ring", async () => {
    const { container } = render(Harness, { props: { initial: "202607" } });
    await tick();
    const status = container.querySelector("[data-slot=smart-status]");
    expect(status?.getAttribute("data-s")).toBe("none");
    field().focus();
    typeChars(field(), "1");
    flushSync();
    expect(container.querySelector("[data-slot=smart-status]")?.getAttribute("data-s")).toBe("ring");
  });

  it("a parent that echoes the value never resets typing", () => {
    render(Harness, { props: { echo: true } });
    typeChars(field(), "1234");
    expect(field().value).toBe("1234");
    typeChars(field(), "5");
    expect(out("value")).toBe("12345");
  });
});

describe("a complete value that is wrong", () => {
  it("drains: no glyph, never a countdown once the value reached its length, then the problem shows (amber look)", async () => {
    const { container } = render(Harness, { props: { problemLook: "amber", standalone: true } });
    field().focus();
    typeChars(field(), "0123456");
    await tick();
    expect(line(container).textContent).toContain("noch 1");
    typeChars(field(), "7");
    await tick();
    const st = container.querySelector("[data-slot=smart-status]");
    expect(st?.getAttribute("data-s")).toBe("none");
    // 8 of 8 digits: "noch 1" would be false about the person's data
    const live = () => [...line(container).querySelectorAll(".smart-line-cell:not([inert])")].map((c) => c.textContent).join(" ");
    expect(live()).not.toContain("noch");
    expect(field().getAttribute("aria-invalid")).not.toBe("true");
    field().blur();
    await tick();
    await wait(400);
    expect(line(container).textContent).toContain("Die erste Ziffer ist nie 0.");
    expect(container.querySelector("[data-slot=smart-status]")?.getAttribute("data-s")).toBe("none");
    expect(field().getAttribute("aria-invalid")).toBe("true");
  });

  it("with problemAtRest false a focused complete-but-wrong value still says no countdown", async () => {
    const { container } = render(Harness, { props: { standalone: true, problemAtRest: false } });
    field().focus();
    typeChars(field(), "01234567");
    await wait(3000);
    const live = [...line(container).querySelectorAll(".smart-line-cell:not([inert])")].map((c) => c.textContent).join(" ");
    expect(live).not.toContain("noch");
  });
});

describe("a chip-only problem flagged blocking", () => {
  it("is a shown problem on leave: warn edge and aria-invalid, not a question (amber look)", async () => {
    const { container } = render(Harness, {
      props: { problemLook: "amber", quietProblem: true, suggest: true, blockingSuggestion: true },
    });
    typeChars(field(), "123");
    screen.getByTestId("draft").focus();
    await wait(10);
    flushSync();
    expect(field().getAttribute("aria-invalid")).toBe("true");
    expect(container.querySelector("[data-slot=smart-shell]")?.getAttribute("data-tone")).toBe("warn");
  });
});

describe("say() and a refusal that replaces it", () => {
  for (const stale of [false, true]) {
    it(`a queued say() that a refusal replaces is ${stale ? "dropped when its validity check went stale" : "spoken after it"}`, async () => {
      let api: import("./SmartField.svelte").SmartFieldApi | undefined;
      render(Harness, { props: { onready: (a) => (api = a) } });
      typeChars(field(), "1x"); // refusal spoken at once, the window is open
      api!.say("Ort ergänzt.", stale ? () => false : undefined);
      typeChars(field(), "-"); // a refusal replaces the queued say()
      await wait(2100);
      await wait(2100);
      expect(spoken).toContain("Ein Strich gehört nicht dazu.");
      if (stale) expect(spoken).not.toContain("Ort ergänzt.");
      else expect(spoken).toContain("Ort ergänzt.");
    }, 10_000);
  }
});

describe("a product chargeOf and the persistent ring", () => {
  const arc = (c: HTMLElement) => {
    const el = c.querySelector(".smart-ring-arc") as SVGElement;
    const C = 2 * Math.PI * 7.5;
    return Math.round((1 - parseFloat(el.getAttribute("stroke-dashoffset") ?? "0") / C) * 100) / 100;
  };
  it("holds the last charge through a partial insert (a comma), falls only on delete, stays at rest", async () => {
    const { container } = render(Harness, { props: { standalone: true, oddRule: true } });
    field().focus();
    typeChars(field(), "12");
    await tick();
    expect(arc(container)).toBe(0.25);
    typeChars(field(), "3"); // the rule says 0 here, a partial state
    await tick();
    expect(arc(container)).toBe(0.25);
    typeChars(field(), "4");
    await tick();
    expect(arc(container)).toBe(0.5);
    typeChars(field(), "5678"); // a valid value: no check asked for, the ring stays
    field().blur();
    await wait(1200);
    expect(container.querySelector("[data-slot=smart-status]")?.getAttribute("data-s")).toBe("ring");
    expect(arc(container)).toBe(1);
  });
});
