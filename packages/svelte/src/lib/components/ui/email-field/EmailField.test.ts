/**
 * EmailField in happy-dom (middle row): attributes, what the
 * line says and what is announced (and how often), the ghost, the typo chip
 * on leave, accept + undo, the soft stop, the charge and the posted payload.
 * The caret, the native undo step and the roll's motion belong to the
 * Storybook plays and the real-browser check.
 */
import { afterEach, beforeEach, describe, expect, it, vi, beforeAll, afterAll } from "vitest";
import { loadIanaTlds } from "./iana-tlds.js";
import { cleanup, render, screen } from "@testing-library/svelte";
import { flushSync, tick } from "svelte";

const spoken = vi.hoisted(() => [] as string[]);
vi.mock("../../../a11y/announce", () => ({
  announce: (message: string) => {
    spoken.push(message);
  },
}));

import Harness from "./EmailField.test.svelte";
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

const field = () => screen.getByRole("textbox") as HTMLInputElement;
const line = (c: HTMLElement) =>
  c.querySelector("[data-smart-line]") as HTMLElement;
const out = (id: string) => screen.getByTestId(id).textContent;
const ghost = (c: HTMLElement) =>
  c.querySelector("[data-slot=smart-ghost]")?.textContent ?? "";
const chips = (c: HTMLElement) => [
  ...line(c).querySelectorAll<HTMLButtonElement>("[data-smart-chip]"),
];
const flush = async (ms = 10) => {
  await tick();
  await new Promise((r) => setTimeout(r, ms));
  flushSync();
};

/** Light binding: the browser edits natively, the field reconciles on `input`. */
function typeNative(text: string) {
  const input = field();
  input.focus();
  for (const c of text) {
    const at = input.selectionEnd ?? input.value.length;
    input.value = input.value.slice(0, at) + c + input.value.slice(at);
    input.setSelectionRange(at + 1, at + 1);
    input.dispatchEvent(
      new InputEvent("input", { inputType: "insertText", data: c }),
    );
    flushSync();
  }
}

function pasteNative(text: string) {
  const input = field();
  input.focus();
  input.dispatchEvent(new Event("paste"));
  input.value = text;
  input.setSelectionRange(text.length, text.length);
  input.dispatchEvent(
    new InputEvent("input", { inputType: "insertFromPaste", data: text }),
  );
  flushSync();
}

async function leave() {
  screen.getByTestId("elsewhere").focus();
  // The shell decides a leave on the next task and the line crossfades after
  // it: under a loaded full run 10 ms was sometimes one task short.
  await flush(40);
}

const submit = () => {
  (screen.getByTestId("go") as HTMLButtonElement).click();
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


// The IANA list is a lazy chunk; these tests judge endings against it.
beforeAll(() => loadIanaTlds());

describe("EmailField", () => {
  it("wires the input for a sign-in: keyboard, autofill pairing, the group's hint", () => {
    const { container } = render(Harness);
    const input = field();
    expect(input.name).toBe("email");
    expect(input.getAttribute("inputmode")).toBe("email");
    expect(input.getAttribute("autocomplete")).toBe("username");
    expect(input.getAttribute("autocapitalize")).toBe("off");
    expect(input.getAttribute("enterkeyhint")).toBe("send");
    expect(input.getAttribute("spellcheck")).toBe("false");
    expect(input.getAttribute("aria-describedby")).toBe("email-hint");
    expect(line(container).id).toBe("email-hint");
    expect(line(container).textContent).toContain(
      "Die Adresse, mit der du im Verein bist.",
    );
    // No lead.
    expect(container.querySelector("[data-slot=smart-lead]")).toBeNull();
  });

  it("autocomplete is 'email' outside a sign-in, and Enter is left to the platform", () => {
    render(Harness, { props: { autocompleteToken: "email" } });
    expect(field().getAttribute("autocomplete")).toBe("email");
    expect(field().hasAttribute("enterkeyhint")).toBe(false);
  });

  it("the charge follows the milestones .25 / .5 / .75, and fills only when the field says done", async () => {
    render(Harness);
    typeNative("max");
    expect(out("charge")).toBe("0.25");
    typeNative("@");
    expect(out("charge")).toBe("0.5");
    typeNative("web.d");
    expect(out("charge")).toBe("0.75");
    typeNative("e");
    // Valid, but open (web.de may still grow): no celebration mid-typing.
    expect(out("verdict")).toBe("valid");
    expect(out("charge")).toBe("0.75");
    expect(screen.getByTestId("go").getAttribute("data-charge")).not.toBe("full");
    // The pause blooms the check; then the bound button (chargeFor → chargeOf) fills.
    await flush(1000);
    expect(out("charge")).toBe("1");
    expect(screen.getByTestId("go").getAttribute("data-charge")).toBe("full");
  });

  it("a typo grown from a valid prefix never fills the button on its way", () => {
    render(Harness);
    typeNative("max@gmial.co");
    expect(out("verdict")).toBe("valid");
    expect(out("charge")).toBe("0.75");
    typeNative("m");
    expect(out("charge")).toBe("0.75");
  });

  it("finishes the provider as a ghost (fine pointer); → takes it as one step to full", () => {
    const { container } = render(Harness);
    typeNative("max@gma");
    expect(ghost(container)).toContain("il.com");
    expect(out("charge")).toBe("0.5");
    field().dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
    );
    flushSync();
    expect(field().value).toBe("max@gmail.com");
    expect(out("verdict")).toBe("valid");
    expect(out("charge")).toBe("1");
  });

  it("refuses an impossible character with its reason, said every time", () => {
    const { container } = render(Harness);
    typeNative("max<");
    expect(field().value).toBe("max");
    expect(line(container).textContent).toContain(
      "‚<‘ geht in einer Adresse nicht.",
    );
    expect(spoken).toContain("‚<‘ geht in einer Adresse nicht.");
  });

  it("a comma after the @ becomes the dot it meant, and the line says so", () => {
    const { container } = render(Harness);
    typeNative("max@web,");
    expect(field().value).toBe("max@web.");
    expect(line(container).textContent).toContain(
      "Aus dem Komma wurde ein Punkt.",
    );
  });

  it("a pasted list lands as its first address and the line says so", async () => {
    const { container } = render(Harness);
    pasteNative("Julia Berger <julia@web.de>, Max <max@gmx.de>");
    await flush();
    expect(field().value).toBe("julia@web.de");
    expect(line(container).textContent).toContain(
      "Erste von 2 Adressen übernommen.",
    );
    // Never a ghost right after a paste.
    expect(ghost(container)).toBe("");
  });

  it("a paste with its spaces removed is a guess: unusual and at .99 until the person edits", async () => {
    const { container } = render(Harness);
    pasteNative("max muster@web.de");
    await flush(1000);
    expect(field().value).toBe("maxmuster@web.de");
    expect(line(container).textContent).toContain("Leerzeichen entfernt – stimmt’s?");
    expect(out("verdict")).toBe("unusual");
    expect(Number(out("charge"))).toBeLessThan(1);
    expect(field().getAttribute("aria-invalid")).not.toBe("true");
    // Leaving does not answer „stimmt’s?": one meaning at a time.
    await leave();
    expect(out("verdict")).toBe("unusual");
    expect(Number(out("charge"))).toBeLessThan(1);
    typeNative("m");
    // The old sentence fades out over two chained animation steps: a
    // fixed wait lost that race whenever a loaded runner fired both timers in
    // one turn, so wait for the sentence itself.
    await vi.waitFor(() =>
      expect(line(container).textContent).not.toContain("Leerzeichen entfernt"),
    );
  });

  it("a space typed between two words of the mailbox is the same guess as the paste: „?“ and the question, never the check", async () => {
    const { container } = render(Harness);
    typeNative("max mustermann@web.de");
    await flush(1500);
    expect(field().value).toBe("maxmustermann@web.de");
    expect(out("verdict")).toBe("unusual");
    expect(Number(out("charge"))).toBeLessThan(1);
    expect(line(container).textContent).toContain("Leerzeichen entfernt – stimmt’s?");
    expect(field().getAttribute("aria-invalid")).not.toBe("true");
    // A dot typed at the join answers it: max.mustermann is what was meant.
    const input = field();
    input.setSelectionRange(3, 3);
    typeNative(".");
    await flush(1500);
    expect(field().value).toBe("max.mustermann@web.de");
    expect(out("verdict")).toBe("valid");
  });

  it("a space before the @ or at the start of the domain joins nothing: no question", async () => {
    render(Harness);
    typeNative("max @web.de");
    await flush(1500);
    expect(field().value).toBe("max@web.de");
    expect(out("verdict")).toBe("valid");
  });

  it("leave without an @ and nothing to offer: the warn line, aria-invalid", async () => {
    const { container } = render(Harness);
    typeNative("julia.berger");
    await leave();
    expect(line(container).textContent).toContain(
      "Da fehlt das @ – etwa max@web.de.",
    );
    expect(field().getAttribute("aria-invalid")).toBe("true");
  });

  it("a chip that only asks never scolds: quiet ?, no warn tone, not invalid until a submit is blocked", async () => {
    const { container } = render(Harness);
    const shell = () => container.querySelector("[data-slot=smart-shell]")!;
    const status = () => container.querySelector("[data-slot=smart-status]")?.getAttribute("data-s");
    typeNative("max@gma");
    await leave();
    expect(status()).toBe("q");
    expect(shell().getAttribute("data-tone")).toBeNull();
    expect(field().getAttribute("aria-invalid")).toBe("false");
    submit();
    await flush();
    expect(out("posted")).toBe("");
    expect(field().getAttribute("aria-invalid")).toBe("true");
  });

  it("leave with a live ghost: the ghost becomes the chip, announced with its place, not a scolding", async () => {
    const { container } = render(Harness);
    typeNative("max@gma");
    await leave();
    expect(line(container).textContent).not.toContain("Da fehlt");
    const [take] = chips(container);
    expect(take?.getAttribute("aria-label")).toBe("Ändern in max@gmail.com");
    expect(spoken.filter((t) => t.includes("max@gmail.com"))).toEqual([
      "Vorschlag unter dem Feld E-Mail-Adresse: Meintest du max@gmail.com?",
    ]);
  });

  it("back in the field after a leave, the chip stays the answer and the ghost steps back: one surface, never the floor sentence", async () => {
    const { container } = render(Harness);
    typeNative("max@gma");
    await leave();
    expect(chips(container)).toHaveLength(2);
    field().focus();
    field().setSelectionRange(7, 7);
    field().dispatchEvent(new Event("select"));
    await flush();
    expect(ghost(container)).toBe("");
    expect(chips(container)[0]?.getAttribute("aria-label")).toBe(
      "Ändern in max@gmail.com",
    );
    expect(line(container).textContent).not.toContain("So passt das noch nicht");
    // Typing on answers the question by hand: the ghost is back, alone.
    typeNative("i");
    // The chips leave with the line's crossfade: wait for them to go.
    await vi.waitFor(() => expect(chips(container)).toHaveLength(0));
    expect(ghost(container)).toContain("l.com");
  });

  it("Enter on a short domain with a live ghost: blocked, explained by the chip, never the floor sentence", async () => {
    const { container } = render(Harness);
    typeNative("max@gma");
    submit();
    await flush();
    expect(out("posted")).toBe("");
    expect(ghost(container)).toBe("");
    expect(chips(container)[0]?.getAttribute("aria-label")).toBe(
      "Ändern in max@gmail.com",
    );
    // The crossfade keeps the outgoing line in the DOM until its animation
    // ends, so wait for the old sentence to go.
    await vi.waitFor(() =>
      expect(line(container).textContent).not.toContain("So passt das noch nicht"),
    );
    expect(spoken.some((t) => t.includes("max@gmail.com"))).toBe(true);
  });

  it("the typo chip on leave marks only the changed characters, and is announced once", async () => {
    const { container } = render(Harness);
    typeNative("max@gmial.com");
    await leave();
    const [take, keep] = chips(container);
    expect(take?.getAttribute("aria-label")).toBe("Ändern in max@gmail.com");
    expect(
      [...take!.querySelectorAll("b")].map((b) => b.textContent).join(""),
    ).toBe("ai");
    expect(keep?.getAttribute("aria-label")).toBe("Nein, passt so");
    // unusual never blocks and never sets aria-invalid.
    expect(out("verdict")).toBe("unusual");
    expect(field().getAttribute("aria-invalid")).not.toBe("true");
    expect(spoken.filter((t) => t.includes("max@gmail.com"))).toHaveLength(1);
  });

  it("taking the chip writes only the changed characters, then offers undo without a timer", async () => {
    const { container } = render(Harness);
    typeNative("max@gmial.com");
    await leave();
    chips(container)[0]!.click();
    await flush();
    expect(field().value).toBe("max@gmail.com");
    expect(out("verdict")).toBe("valid");
    expect(out("charge")).toBe("1");
    expect(line(container).textContent).toContain("Rückgängig");
    await flush(3200);
    expect(line(container).textContent).toContain("Rückgängig");
    // Undo restores what was typed; the same chip does not come straight back.
    screen.getByRole("button", { name: /Rückgängig/ }).click();
    await flush();
    expect(field().value).toBe("max@gmial.com");
    await vi.waitFor(() => expect(chips(container)).toHaveLength(0));
    // The undo answered the question: settled at once, the check, no „?".
    expect(container.querySelector("[data-slot=smart-status]")?.getAttribute("data-s")).toBe("check");
    await leave();
    expect(container.querySelector("[data-slot=smart-status]")?.getAttribute("data-s")).toBe("check");
  });

  it("an undone correction declines that typo only: a new address on the same provider still completes", async () => {
    const { container } = render(Harness);
    typeNative("julia@gmial.con");
    await leave();
    chips(container)[0]!.click();
    await flush();
    screen.getByRole("button", { name: /Rückgängig/ }).click();
    await flush();
    expect(field().value).toBe("julia@gmial.con");
    const input = field();
    input.focus();
    input.value = "";
    input.dispatchEvent(new InputEvent("input", { inputType: "deleteContentBackward" }));
    flushSync();
    // „gm" alone completes nothing on any field (gmx.de or gmail.com?);
    // „gma" completes, after the undo as on a fresh field.
    typeNative("julia@gma");
    await flush(400);
    expect(ghost(container)).toBe("il.com");
  });

  it("a correction that only deletes strikes the removed letters (the owner's pick strike)", async () => {
    const { container } = render(Harness);
    typeNative("max@gmx.dee");
    await leave();
    const chip = chips(container)[0]!;
    expect(chip.getAttribute("aria-label")).toContain("max@gmx.de");
    expect(chip.querySelector(".smart-chip-del")).toBeNull();
    const removed = chip.querySelector(".smart-chip-removed")!;
    // A hair space each side carries the strike past a narrow glyph („l").
    expect(removed.textContent).toBe("\u200ae\u200a");
    expect(removed.getAttribute("aria-hidden")).toBe("true");
    expect(chip.textContent).toBe("max@gmx.de\u200ae\u200a");
  });

  it("taking a suggestion counts as rest: the check blooms at once, no 900 ms hold", async () => {
    const { container } = render(Harness);
    const status = () =>
      container
        .querySelector("[data-slot=smart-status]")
        ?.getAttribute("data-s");
    typeNative("max@gmial.com");
    await leave();
    field().focus();
    await flush();
    expect(status()).not.toBe("check");
    chips(container)[0]!.click();
    await flush();
    expect(field().value).toBe("max@gmail.com");
    expect(status()).toBe("check");
  });

  it("an answered typo on a known ending settles with the check, not a lasting „?\"", async () => {
    const { container } = render(Harness);
    typeNative("max@gmial.com");
    await leave();
    const x = chips(container).find((b) => b.getAttribute("aria-label") === "Nein, passt so");
    expect(x).toBeTruthy();
    x!.click();
    await flush();
    await leave();
    expect(container.querySelector("[data-slot=smart-status]")?.getAttribute("data-s")).toBe("check");
  });

  it("an answered typo on an unknown ending keeps the „?\" and asks about the ending", async () => {
    const { container } = render(Harness);
    typeNative("max@gmx.dee");
    await leave();
    const x = chips(container).find((b) => b.getAttribute("aria-label") === "Nein, passt so");
    expect(x).toBeTruthy();
    x!.click();
    await flush();
    await leave();
    expect(container.querySelector("[data-slot=smart-status]")?.getAttribute("data-s")).not.toBe("check");
    expect(line(container).textContent).toContain("kennen wir nicht");
    expect(out("verdict")).toBe("unusual");
  });

  it("`tldAnswer` default (the chosen one): an unknown ending's question offers „Ja, passt so“", async () => {
    const { container } = render(Harness);
    typeNative("julia@web.zzq");
    await leave();
    expect(line(container).textContent).toContain("kennen wir nicht");
    expect(chips(container).map((b) => b.textContent?.trim())).toEqual(["Ja, passt so"]);
  });

  it("`leave` shows the question alone; `confirm` adds „Ja, passt so“, which settles it with the check", async () => {
    const plain = render(Harness, { props: { tldAnswer: "leave" } });
    typeNative("julia@web.zzq");
    await leave();
    expect(line(plain.container).textContent).toContain("kennen wir nicht");
    expect(chips(plain.container)).toHaveLength(0);
    plain.unmount();

    const { container } = render(Harness, { props: { tldAnswer: "confirm" } });
    typeNative("julia@web.zzq");
    await leave();
    const yes = chips(container).find((b) => b.textContent?.trim() === "Ja, passt so");
    expect(yes).toBeTruthy();
    expect(line(container).textContent).toContain("kennen wir nicht");
    yes!.click();
    await flush();
    await leave();
    expect(out("verdict")).toBe("valid");
    expect(container.querySelector("[data-slot=smart-status]")?.getAttribute("data-s")).toBe("check");
  });

  it("× keeps the typed address: the value turns valid and the chip stays away", async () => {
    const { container } = render(Harness);
    typeNative("max@gmial.com");
    await leave();
    chips(container)[1]!.click();
    await flush();
    expect(field().value).toBe("max@gmial.com");
    await vi.waitFor(() => expect(chips(container)).toHaveLength(0));
    expect(out("verdict")).toBe("valid");
    expect(out("charge")).toBe("1");
    // The „?" goes with its question.
    expect(container.querySelector("[data-slot=smart-status]")?.getAttribute("data-s")).not.toBe("q");
  });

  it("soft stop: Enter within the pause shows the chip once, the second press sends as typed", async () => {
    const { container } = render(Harness);
    typeNative("max@gmial.com");
    submit();
    await flush();
    expect(out("posted")).toBe("");
    expect(screen.getByTestId("go").textContent).toContain("Trotzdem senden");
    // Focus stays in the field (a second Enter sends as typed); the chip shows
    // and the shell says once what the second press does.
    expect(chips(container)[0]?.getAttribute("aria-label")).toBe("Ändern in max@gmail.com");
    expect(document.activeElement).toBe(field());
    await flush(2100);
    expect(
      spoken.filter((t) => t.includes("Nochmal senden schickt deine Eingabe.")),
    ).toEqual(["Vorschlag unter dem Feld E-Mail-Adresse: Meintest du max@gmail.com? Nochmal senden schickt deine Eingabe."]);
    submit();
    await flush();
    expect(out("posted")).toBe("max@gmial.com");
    // The field itself says so (bind:softStopped / onsoftstop, from the
    // shell's SmartFieldState.softStopped): no guard plumbing; the next edit lifts it.
    expect(out("held")).toBe("true");
    typeNative("x");
    expect(out("held")).toBe("true,false");
  });

  it("answering the soft stop with × ends it: the action is „Link senden“ again", async () => {
    const { container } = render(Harness);
    typeNative("max@gmial.com");
    submit();
    await flush();
    expect(screen.getByTestId("go").textContent).toContain("Trotzdem senden");
    chips(container)[1]!.click();
    await flush();
    expect(screen.getByTestId("go").textContent).toContain("Link senden");
    expect(out("held")).toBe("true,false");
  });

  it("after × on an unknown ending's typo, the chip goes and the ending's own question stays", async () => {
    const { container } = render(Harness);
    typeNative("max@gmail.con");
    await leave();
    chips(container)[1]!.click();
    await flush(2100);
    // Only the ending's own answer is left (`confirm`): × answered the typo alone.
    expect(chips(container).map((b) => b.textContent?.trim())).toEqual(["Ja, passt so"]);
    expect(line(container).textContent).toContain("kennen wir nicht");
    // The ending is still open: the action holds below full.
    expect(out("charge")).not.toBe("1");
  });

  it("no soft stop for a plain contact field (autocomplete=email)", async () => {
    render(Harness, { props: { autocompleteToken: "email" } });
    typeNative("max@gmial.com");
    submit();
    await flush();
    expect(out("posted")).toBe("max@gmial.com");
  });

  it.each([
    ["an unknown ending", "julia@web.zzq"],
    ["a likely typo", "max@gmial.com"],
  ])("a stored address with %s is asked about at rest, and never holds the first save", async (_, stored) => {
    const { container } = render(Harness, { props: { autocompleteToken: "email", initial: stored } });
    await flush();
    expect(chips(container).length).toBeGreaterThan(0);
    submit();
    await flush();
    expect(out("posted")).toBe(stored);
  });

  it.each([
    ["an unknown ending", "julia@web.zzq"],
    ["a likely typo", "max@gmial.com"],
  ])("`seededCheck` off: a stored address with %s is not asked about until the person edits it", async (_, stored) => {
    const { container } = render(Harness, {
      props: { autocompleteToken: "email", initial: stored, seededCheck: false },
    });
    const status = () => container.querySelector("[data-slot=smart-status]")?.getAttribute("data-s");
    await flush();
    expect(chips(container)).toHaveLength(0);
    expect(line(container).textContent).toContain("Die Adresse, mit der du im Verein bist.");
    expect(status()).toBe("none");
    // Passing through the field is no edit.
    field().focus();
    await flush();
    await leave();
    expect(chips(container)).toHaveLength(0);
    submit();
    await flush();
    expect(out("posted")).toBe(stored);
    // The person's own value is asked about, the same one typed again too.
    pasteNative("");
    typeNative(stored);
    await leave();
    expect(chips(container).length).toBeGreaterThan(0);
  });

  it("`seededCheck` off: a sign-in's speed bump does not stop a stored typo, and the action is ready", async () => {
    render(Harness, { props: { initial: "max@gmial.com", seededCheck: false } });
    await flush();
    expect(out("charge")).toBe("1");
    expect(out("line")).toBe("");
    submit();
    await flush();
    expect(out("held")).toBe("");
    expect(out("posted")).toBe("max@gmial.com");
    expect(spoken).toEqual([]);
  });

  it("`seededCheck` off: an autofilled typo is the person's, also after leaving tidied its text", async () => {
    const { container } = render(Harness, {
      props: { autocompleteToken: "email", seededCheck: false },
    });
    const input = field();
    input.focus();
    input.value = "max@Gmial.com";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    flushSync();
    await leave();
    expect(field().value).toBe("max@gmial.com");
    expect(chips(container).length).toBeGreaterThan(0);
  });

  it("`seededCheck` off: a held typo is forgotten when the form puts the stored one back", async () => {
    const { container } = render(Harness, { props: { initial: "max@gmial.com", seededCheck: false } });
    await flush();
    pasteNative("eva@gmial.com");
    submit();
    await flush();
    expect(out("held")).toBe("true");
    expect(chips(container).length).toBeGreaterThan(0);
    screen.getByTestId("restore").click();
    await flush();
    expect(field().value).toBe("max@gmial.com");
    await vi.waitFor(() => expect(chips(container)).toHaveLength(0));
    expect(out("held")).toBe("true,false");
    expect(screen.getByTestId("go").textContent).toContain("Link senden");
  });

  it("`seededCheck` off: a stored address the form puts back after an edit wears no check", async () => {
    const { container } = render(Harness, {
      props: { autocompleteToken: "email", initial: "eva@gmail.com", seededCheck: false },
    });
    const status = () => container.querySelector("[data-slot=smart-status]")?.getAttribute("data-s");
    await flush();
    pasteNative("max@gmail.com");
    await leave();
    expect(status()).toBe("check");
    screen.getByTestId("restore").click();
    await flush();
    expect(field().value).toBe("eva@gmail.com");
    expect(status()).toBe("none");
  });

  it("`seededCheck` off: leaving a stored address the form put back tidies it and makes it nobody's edit", async () => {
    const { container } = render(Harness, {
      props: { autocompleteToken: "email", initial: "eva@Gmail.com", seededCheck: false },
    });
    const status = () => container.querySelector("[data-slot=smart-status]")?.getAttribute("data-s");
    await flush();
    pasteNative("max@gmail.com");
    await leave();
    screen.getByTestId("restore").click();
    await flush();
    field().focus();
    await flush();
    await leave();
    expect(field().value).toBe("eva@gmail.com");
    expect(status()).toBe("none");
  });

  it("`seededCheck` off: a stored address that cannot be sent is still a problem", async () => {
    const { container } = render(Harness, {
      props: { autocompleteToken: "email", initial: "max@verein", seededCheck: false },
    });
    submit();
    await flush();
    expect(out("posted")).toBe("");
    expect(line(container).textContent).toContain("Da fehlt noch die Endung");
  });

  it("binds (and the formdata listener posts) the domain in its ASCII form", () => {
    render(Harness, { props: { autocompleteToken: "email" } });
    typeNative("max@müller.de");
    expect(field().value).toBe("max@müller.de");
    expect(out("value")).toBe("max@xn--mller-kva.de");
  });

  it("a blocking value never submits; the field takes focus and shows why", async () => {
    const { container } = render(Harness);
    typeNative("max@verein");
    screen.getByTestId("elsewhere").focus();
    submit();
    await flush();
    expect(out("posted")).toBe("");
    expect(document.activeElement).toBe(field());
    expect(line(container).textContent).toContain("Da fehlt noch die Endung");
  });

  it("asciiOnly: an umlaut before the @ blocks, with the transliteration as the way out", async () => {
    const { container } = render(Harness, { props: { asciiOnly: true } });
    typeNative("jürgen@web.de");
    await leave();
    expect(out("verdict")).toBe("invalid");
    expect(line(container).textContent).toContain("Nur ohne Umlaute:");
    // It blocks, so the chip has no "keep mine", and the shell
    // shows the warn edge and aria-invalid from the validation's `blocking` flag.
    expect(field().getAttribute("aria-invalid")).toBe("true");
    expect(container.querySelector("[data-smart-line] [aria-label='Nein, passt so']")).toBeNull();
    expect(chips(container)[0]?.getAttribute("aria-label")).toBe(
      "Ändern in juergen@web.de",
    );
  });

  it("asciiOnly: the blocking chip marks the field invalid the moment it shows, before leave", async () => {
    const { container } = render(Harness, { props: { asciiOnly: true } });
    typeNative("jürgen@web.de");
    await new Promise((r) => setTimeout(r, 1400));
    flushSync();
    expect(line(container).textContent).toContain("Nur ohne Umlaute:");
    expect(field().getAttribute("aria-invalid")).toBe("true");
    expect(container.querySelector("[data-slot=smart-shell]")?.getAttribute("data-tone")).toBe("critical");
  });

  it("`asciiTone` `leave`: the blocked address stays amber and not yet invalid while focused, red once left", async () => {
    const { container } = render(Harness, { props: { asciiOnly: true, asciiTone: "leave" } });
    typeNative("jürgen@web.de");
    await new Promise((r) => setTimeout(r, 1400));
    flushSync();
    expect(line(container).textContent).toContain("Nur ohne Umlaute:");
    expect(field().getAttribute("aria-invalid")).toBe("false");
    expect(container.querySelector("[data-slot=smart-shell]")?.getAttribute("data-tone")).toBe("warn");
    await leave();
    expect(field().getAttribute("aria-invalid")).toBe("true");
    expect(container.querySelector("[data-slot=smart-shell]")?.getAttribute("data-tone")).toBe("critical");
  });

  it("asciiOnly speaks the blocking frame it shows, never a question", async () => {
    render(Harness, { props: { asciiOnly: true } });
    typeNative("jürgen@web.de");
    await leave();
    await new Promise((r) => setTimeout(r, 2300));
    const said = spoken.join(" | ");
    expect(said).toContain("Nur ohne Umlaute: juergen@web.de");
    expect(said).not.toContain("Meintest du juergen@web.de");
  });

  it("asciiOnly keeps the words of the blocking chip, however long the address", async () => {
    const { container } = render(Harness, { props: { asciiOnly: true } });
    typeNative("björn.hölderlin-schäfer@web.de");
    await leave();
    expect(line(container).textContent).toContain("Nur ohne Umlaute:");
    expect(field().getAttribute("aria-invalid")).toBe("true");
  });

  it("asciiOnly reserves 2.4 rows from mount up to 375 px, where the blocking chip wraps; one row from 376 px, like every field", async () => {
    const mq = (matches: boolean) =>
      vi.stubGlobal("matchMedia", (q: string) => ({
        matches: matches && q.includes("375"),
        media: q,
        addEventListener() {},
        removeEventListener() {},
      }));
    const rows = async (props: { asciiOnly: boolean }) => {
      cleanup();
      const { container } = render(Harness, { props });
      await flush();
      return (line(container) as HTMLElement).style.getPropertyValue("--smart-line-rows");
    };
    mq(true);
    expect(await rows({ asciiOnly: true })).toBe("2.4");
    expect(await rows({ asciiOnly: false })).toBe("1");
    mq(false);
    expect(await rows({ asciiOnly: true })).toBe("1");
    expect(await rows({ asciiOnly: false })).toBe("1");
    vi.unstubAllGlobals();
  });

  it("remembered: an empty field offers the person's own address after 300 ms, never filled by itself", async () => {
    const { container } = render(Harness, {
      props: { remembered: ["julia.berger@web.de"] },
    });
    field().focus();
    await flush();
    expect(chips(container)).toHaveLength(0);
    await flush(320);
    // An offer, never paint that looks typed or like the placeholder: a named
    // chip on every pointer, and said.
    expect(ghost(container)).toBe("");
    expect(chips(container)[0]?.getAttribute("aria-label")).toBe(
      "Deine Adresse einsetzen: julia.berger@web.de",
    );
    expect(spoken).toContain("Deine Adresse einsetzen: julia.berger@web.de");
    expect(field().value).toBe("");
    chips(container)[0]!.click();
    await flush();
    expect(field().value).toBe("julia.berger@web.de");
  });

  it("remembered default (pick A): the chip is the address alone, marked in pink", async () => {
    const { container } = render(Harness, { props: { remembered: ["julia.berger@web.de"] } });
    field().focus();
    await flush(320);
    expect(container.querySelector(".smart-sugg-lead")).toBeNull();
    const chip = chips(container)[0]!;
    expect(chip.querySelectorAll("b").length).toBeGreaterThan(0);
    // Sight and speech: the name still says whose address it is.
    expect(chip.getAttribute("aria-label")).toContain("julia.berger@web.de");
  });

  it("remembered: `lead` says „Deine Adresse:“ before an unmarked address; `address` marks it all", async () => {
    const lead = render(Harness, { props: { remembered: ["julia.berger@web.de"], rememberedLook: "lead" } });
    field().focus();
    await flush(320);
    const row = lead.container.querySelector(".smart-sugg[data-kind='completion']")!;
    expect(row.querySelector(".smart-sugg-lead")?.textContent).toBe("Deine Adresse:");
    expect(row.querySelector(".smart-sugg-lead")?.getAttribute("aria-hidden")).toBe("true");
    // Pink keeps meaning "changed": nothing in the remembered address is.
    expect(chips(lead.container)[0]!.querySelectorAll("b")).toHaveLength(0);
    lead.unmount();

    const addr = render(Harness, { props: { remembered: ["julia.berger@web.de"], rememberedLook: "address" } });
    field().focus();
    await flush(320);
    expect(addr.container.querySelector(".smart-sugg-lead")).toBeNull();
    expect(chips(addr.container)[0]!.querySelectorAll("b").length).toBeGreaterThan(0);
  });
});
