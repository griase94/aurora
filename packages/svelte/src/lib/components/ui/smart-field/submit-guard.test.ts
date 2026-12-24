import { afterEach, describe, expect, it, vi, beforeAll, afterAll } from "vitest";

const announce = vi.hoisted(() => vi.fn());
vi.mock("../../../a11y/announce", () => ({ announce }));
import { tick } from "svelte";
import { smartSubmitGuard, type GuardField } from "./submit-guard.js";
import { attachFormData } from "./form-data.js";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";
import { smartFieldMessagesDe } from "../../../locales/de/smart-field.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

function setup() {
  document.body.innerHTML = `
    <form novalidate>
      <input id="a" name="a" />
      <input id="b" name="b" />
      <button id="send" type="submit">Senden</button>
      <button id="draft" type="submit" formnovalidate>Entwurf</button>
      <button id="back" type="submit" data-guard="off">Zurück</button>
    </form>`;
  const form = document.querySelector("form")!;
  const a = document.getElementById("a") as HTMLInputElement;
  const b = document.getElementById("b") as HTMLInputElement;
  return { form, a, b };
}

function field(
  input: HTMLInputElement,
  o: Partial<GuardField> & { block?: boolean } = {},
): GuardField & {
  calls: string[];
} {
  const calls: string[] = [];
  return {
    calls,
    input,
    label: () => input.id.toUpperCase(),
    settle: () => calls.push("settle"),
    blocking: () => !!o.block,
    complete: () => !o.block,
    showProblem: () => calls.push("problem"),
    problemText: () => `problem ${input.id}`,
    focus: () => {
      calls.push("focus");
      input.focus();
    },
    speak: (t) => calls.push(`speak:${t}`),
    ...o,
  };
}

function submit(form: HTMLFormElement, submitterId = "send") {
  const ev = new Event("submit", {
    cancelable: true,
    bubbles: true,
  }) as SubmitEvent;
  Object.defineProperty(ev, "submitter", {
    value: document.getElementById(submitterId),
  });
  const later = vi.fn();
  form.addEventListener("submit", later); // stands in for enhance (bubble, registered after)
  form.dispatchEvent(ev);
  form.removeEventListener("submit", later);
  return {
    prevented: ev.defaultPrevented,
    reachedEnhance: later.mock.calls.length > 0,
  };
}

afterEach(() => {
  document.body.innerHTML = "";
  announce.mockClear();
});

describe("native validation of the controls that are not smart fields", () => {
  it("a required checkbox beside a valid smart field still blocks, in the kit's German voice (no browser bubble)", () => {
    const { form, a } = setup();
    form.insertAdjacentHTML("afterbegin", `<input type="checkbox" id="consent" required />`);
    const consent = document.getElementById("consent") as HTMLInputElement;
    const report = vi.spyOn(consent, "reportValidity");
    const said: string[] = [];
    form.addEventListener("fieldproblem", (e) => said.push((e as CustomEvent<{ message: string }>).detail.message));
    const unregister = smartSubmitGuard(form, () => smartFieldMessagesDe).register(field(a));
    expect(form.noValidate).toBe(true);
    const r = submit(form);
    expect(r.prevented).toBe(true);
    expect(r.reachedEnhance).toBe(false);
    expect(report).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(consent);
    expect(said).toEqual(["Das brauchen wir noch."]);
    consent.checked = true;
    expect(submit(form).prevented).toBe(false);
    unregister();
    expect(form.noValidate).toBe(true); // setup() made it novalidate itself: restored, not forced off
  });

  it("marks EVERY blocking native control, and focuses only the first", () => {
    // An empty Straße once stood unflagged beside a
    // flagged PLZ/Ort pair, because only the first plain control was named.
    const { form, a } = setup();
    const street = Object.assign(document.createElement("input"), { id: "street", required: true });
    const town = Object.assign(document.createElement("input"), { id: "town", required: true });
    form.prepend(street, town);
    const marked: string[] = [];
    form.addEventListener("fieldproblem", (e) => marked.push((e.target as HTMLElement).id));
    smartSubmitGuard(form).register(field(a));
    expect(submit(form).prevented).toBe(true);
    expect(marked.sort()).toEqual(["street", "town"]);
    expect(document.activeElement).toBe(street);
    street.value = "Musterstraße 1";
    town.value = "München";
    expect(submit(form).prevented).toBe(false);
  });

  it("the last smart field gone, the form validates natively again", () => {
    const { form, a } = setup();
    form.noValidate = false;
    const unregister = smartSubmitGuard(form).register(field(a));
    expect(form.noValidate).toBe(true);
    unregister();
    expect(form.noValidate).toBe(false);
  });

  it("the first blocking control in DOM order gets the attention, native or smart", () => {
    const { form, a } = setup();
    form.insertAdjacentHTML("afterbegin", `<input type="checkbox" id="consent" required />`);
    const consent = document.getElementById("consent") as HTMLInputElement;
    const report = vi.spyOn(consent, "reportValidity");
    const fa = field(a, { block: true });
    smartSubmitGuard(form).register(fa);
    expect(submit(form).prevented).toBe(true);
    expect(report).not.toHaveBeenCalled();
    expect(document.activeElement?.id).toBe("consent"); // the checkbox comes first
    expect(fa.calls).toContain("problem"); // the smart field still shows its problem
    expect(fa.calls).not.toContain("focus");
  });

  it("a smart input's own native state is never asked: the smart field decides", () => {
    const { form, a } = setup();
    a.required = true; // empty and natively invalid, but its smart field says it is fine
    smartSubmitGuard(form).register(field(a));
    expect(submit(form).prevented).toBe(false);
  });
});

describe("smartSubmitGuard", () => {
  it("is one guard per form, and makes the form novalidate (the guard is the validator)", () => {
    const { form } = setup();
    form.noValidate = false;
    expect(smartSubmitGuard(form)).toBe(smartSubmitGuard(form));
    expect(form.noValidate).toBe(true);
  });

  it("lets a clean form through and settles every field first", () => {
    const { form, a, b } = setup();
    const g = smartSubmitGuard(form);
    const fa = field(a);
    const fb = field(b);
    g.register(fa);
    g.register(fb);
    const r = submit(form);
    expect(r).toEqual({ prevented: false, reachedEnhance: true });
    expect(fa.calls).toEqual(["settle"]);
  });

  it("blocks, shows every problem and focuses the FIRST blocking field in DOM order", () => {
    const { form, a, b } = setup();
    const g = smartSubmitGuard(form);
    const fb = field(b, { block: true });
    const fa = field(a, { block: true });
    g.register(fb); // registered out of DOM order on purpose
    g.register(fa);
    const r = submit(form);
    expect(r).toEqual({ prevented: true, reachedEnhance: false });
    expect(fa.calls).toEqual(["settle", "problem", "focus"]);
    expect(fb.calls).toEqual(["settle", "problem"]);
    expect(document.activeElement).toBe(a);
  });

  it("speaks the problem when the first blocking field is already focused (Enter in it)", () => {
    const { form, a } = setup();
    const g = smartSubmitGuard(form);
    const fa = field(a, { block: true });
    g.register(fa);
    a.focus();
    submit(form);
    expect(fa.calls).toContain("speak:problem a");
    expect(fa.calls).not.toContain("focus");
  });

  it("skips entirely for formnovalidate and data-guard=off submitters", () => {
    const { form, a } = setup();
    const g = smartSubmitGuard(form);
    const fa = field(a, { block: true });
    g.register(fa);
    expect(submit(form, "draft")).toEqual({
      prevented: false,
      reachedEnhance: true,
    });
    expect(submit(form, "back")).toEqual({
      prevented: false,
      reachedEnhance: true,
    });
    expect(fa.calls).toEqual([]);
  });

  it("soft stop: the first submit with an unanswered confident suggestion stops once, the second goes through", () => {
    const { form, a } = setup();
    const g = smartSubmitGuard(form);
    const focusSuggestion = vi.fn();
    g.register(field(a, { softStop: () => "max@gmial.com", focusSuggestion }));
    expect(submit(form).prevented).toBe(true);
    expect(g.softStopped).toBe(true);
    expect(focusSuggestion).toHaveBeenCalledOnce();
    expect(submit(form)).toEqual({ prevented: false, reachedEnhance: true });
    expect(g.softStopped).toBe(false);
  });

  function mixed() {
    document.body.innerHTML = `
      <form>
        <label for="first">First name <span aria-hidden="true">*</span></label>
        <input id="first" required />
        <input id="a" />
        <fieldset>
          <legend>Paid by</legend>
          <label><input type="radio" name="by" value="card" required /> Card</label>
          <label><input type="radio" name="by" value="cash" required /> Cash</label>
        </fieldset>
        <input aria-label="Reference" pattern="[0-9]+" value="x" />
        <input id="fine" required value="ok" />
      </form>`;
    const form = document.querySelector("form")!;
    const guard = smartSubmitGuard(form, () => ({ required: "Needed.", notYet: "Not yet." }));
    const smart = field(document.getElementById("a") as HTMLInputElement, { block: true });
    guard.register(smart);
    return { form, guard, smart };
  }

  it("gaps list native controls too, in document order, called as on screen", () => {
    const { form, guard, smart } = mixed();
    const told = vi.fn();
    form.addEventListener("fieldproblem", told);
    const gaps = guard.gaps();
    expect(gaps.map(({ label, message }) => [label, message])).toEqual([
      ["First name", "Needed."],
      ["A", "problem a"],
      ["Paid by", "Needed."],
      ["Reference", "Not yet."],
    ]);
    // Every one can be led to, one without an id of its own too.
    expect(gaps.map((gap) => document.getElementById(gap.target)?.matches("input"))).toEqual(
      Array(4).fill(true),
    );
    expect(guard.gaps().map((gap) => gap.key)).toEqual(gaps.map((gap) => gap.key));
    // Asking marks nothing.
    expect(told).not.toHaveBeenCalled();
    expect(smart.calls).toEqual([]);
  });

  it("a footer that refuses the press has every gap shown, without focus or a submit", () => {
    const { form, guard, smart } = mixed();
    const told: string[] = [];
    form.addEventListener("fieldproblem", (e) =>
      told.push((e as CustomEvent<{ message: string }>).detail.message),
    );
    const cb = vi.fn();
    guard.subscribe(cb);
    form.dispatchEvent(new CustomEvent("formrefuse"));
    expect(smart.calls).toEqual(["settle", "problem"]);
    expect(told).toEqual(["Needed.", "Needed.", "Not yet."]);
    expect(cb.mock.calls).toEqual([["blocked"]]);
    expect(document.activeElement).toBe(document.body);
  });

  it("says the sentence of the gap a refused press leaves the focus in, unless a summary does", async () => {
    const { form } = mixed();
    const first = document.getElementById("first")!;
    /** A press from `from`; the footer moves focus to `to`. */
    const refuse = async (from: HTMLElement, to: HTMLElement) => {
      from.focus();
      announce.mockClear();
      form.dispatchEvent(new CustomEvent("formrefuse"));
      to.focus();
      await Promise.resolve();
      return announce.mock.calls.map(([text]) => text);
    };
    const second = document.getElementById("a")!;
    expect(await refuse(first, first)).toEqual(["Needed."]);
    // The footer's own list may start at a later gap than the guard's.
    expect(await refuse(second, second)).toEqual(["problem a"]);
    // Focus that moves is read where it lands.
    expect(await refuse(second, first)).toEqual([]);
    expect(await refuse(document.getElementById("fine")!, first)).toEqual([]);
    form.insertAdjacentHTML("afterbegin", '<div data-slot="error-summary"></div>');
    expect(await refuse(first, first)).toEqual([]);
  });

  it("calls a control without a label of its own as the field around it", () => {
    document.body.innerHTML = `
      <form>
        <input id="a" />
        <div data-slot="field">
          <span data-slot="field-label">Country</span>
          <button type="button">Choose</button>
          <input required aria-hidden="true" tabindex="-1" />
        </div>
        <label aria-label="Accept"><input type="checkbox" required /></label>
      </form>`;
    const guard = smartSubmitGuard(document.querySelector("form")!);
    guard.register(field(document.getElementById("a") as HTMLInputElement));
    expect(guard.gaps().map((gap) => gap.label)).toEqual(["Country", "Accept"]);
  });

  it("a blocked submit still fires the browser's `invalid` on the native controls", () => {
    const { form } = mixed();
    const invalid = vi.fn();
    document.getElementById("first")!.addEventListener("invalid", invalid);
    submit(form);
    expect(invalid).toHaveBeenCalledOnce();
  });

  it("tells a subscriber what the press came to, and an edit that lifts a hold apart from it", () => {
    const { form, a } = setup();
    const g = smartSubmitGuard(form);
    const cb = vi.fn();
    g.subscribe(cb);
    let block = true;
    g.register(field(a, { blocking: () => block, softStop: () => "guess" }));
    submit(form);
    block = false;
    submit(form);
    g.lapse(a);
    submit(form);
    expect(cb.mock.calls.flat()).toEqual(["blocked", "soft-stopped", "lapsed", "passed"]);
  });

  it("a refusal that pushes the first gap down brings it back into view, and only then", async () => {
    const { form, a, b } = setup();
    const g = smartSubmitGuard(form);
    g.register(field(a, { block: true }));
    let top = 600;
    vi.spyOn(a, "getBoundingClientRect").mockImplementation(() => new DOMRect(0, top, 300, 44));
    const shown = vi.spyOn(a, "scrollIntoView").mockImplementation(() => {});
    submit(form);
    await tick();
    expect(shown).not.toHaveBeenCalled();
    // The page draws a summary above the field.
    const off = g.subscribe(() => (top = 762));
    submit(form);
    await tick();
    expect(shown).toHaveBeenCalledExactlyOnceWith({ block: "center" });
    // A page that moves the focus itself keeps it.
    off();
    g.subscribe(() => {
      top = 900;
      b.focus();
    });
    submit(form);
    await tick();
    expect(shown).toHaveBeenCalledOnce();
  });

  it("gaps name the open fields and complete() reads a section", () => {
    const { form, a, b } = setup();
    const g = smartSubmitGuard(form);
    g.register(field(a, { block: true }));
    g.register(field(b));
    expect(g.gaps().map((x) => x.label)).toEqual(["A"]);
    expect(g.complete([b])).toBe(true);
    expect(g.complete([a, b])).toBe(false);
  });

  it("notifies subscribers after every guarded attempt, and uninstalls with the last field", () => {
    const { form, a } = setup();
    const g = smartSubmitGuard(form);
    const cb = vi.fn();
    g.subscribe(cb);
    const off = g.register(field(a, { block: true }));
    submit(form);
    expect(cb).toHaveBeenCalledOnce();
    off();
    expect(smartSubmitGuard(form)).not.toBe(g);
  });
});

describe("attachFormData", () => {
  it("swaps the payload into the form's FormData under the field's name (no hidden input)", () => {
    // happy-dom never fires `formdata` for `new FormData(form)` (browsers do;
    // the Storybook play proves that half), so the event is dispatched here.
    const { form, a } = setup();
    a.value = "12,50 + 3,20";
    const off = attachFormData(a, () => ({ name: "a", payload: "1570" }));
    const fire = () => {
      const fd = new FormData();
      fd.set("a", a.value);
      form.dispatchEvent(Object.assign(new Event("formdata"), { formData: fd }));
      return fd.get("a");
    };
    expect(fire()).toBe("1570");
    off();
    expect(fire()).toBe("12,50 + 3,20");
  });

  it("rows that share a name each keep their own value (read with getAll)", () => {
    const form = document.createElement("form");
    const rows = ["12,50", "3,20", "8,90"].map((v) => {
      const input = document.createElement("input");
      input.name = "betrag";
      input.value = v;
      form.append(input);
      return input;
    });
    document.body.append(form);
    // Only the middle row is a smart field with a payload of its own.
    const off = attachFormData(rows[1]!, () => ({ name: "betrag", payload: "320" }));
    const fd = new FormData();
    for (const r of rows) fd.append("betrag", r.value);
    form.dispatchEvent(Object.assign(new Event("formdata"), { formData: fd }));
    expect(fd.getAll("betrag")).toEqual(["12,50", "320", "8,90"]);
    off();
    form.remove();
  });

  it("a disabled fieldset or an unchecked box of the same name never collapses the rows", () => {
    const form = document.createElement("form");
    const fs = document.createElement("fieldset");
    fs.disabled = true;
    const off1 = document.createElement("input");
    off1.name = "betrag";
    off1.value = "99,00";
    fs.append(off1);
    form.append(fs);
    const rows = ["12,50", "3,20"].map((v) => {
      const input = document.createElement("input");
      input.name = "betrag";
      input.value = v;
      form.append(input);
      return input;
    });
    const box = document.createElement("input");
    box.type = "checkbox";
    box.name = "betrag";
    form.append(box);
    document.body.append(form);
    const off = attachFormData(rows[1]!, () => ({ name: "betrag", payload: "320" }));
    // FormData's own entries: the disabled one and the unchecked box post nothing.
    const fd = new FormData();
    for (const r of rows) fd.append("betrag", r.value);
    form.dispatchEvent(Object.assign(new Event("formdata"), { formData: fd }));
    expect(fd.getAll("betrag")).toEqual(["12,50", "320"]);
    off();
    form.remove();
  });

  it("does nothing for an input outside a form", () => {
    const input = document.createElement("input");
    expect(() =>
      attachFormData(input, () => ({ name: "x", payload: "y" }))(),
    ).not.toThrow();
  });
});

describe("reveal: a press the product refused itself", () => {
  it("settles every field and shows each blocking field's problem, without focus, speech or a notification", () => {
    const { form, a, b } = setup();
    const guard = smartSubmitGuard(form);
    const fa = field(a);
    const fb = field(b, { block: true });
    const off = [guard.register(fa), guard.register(fb)];
    const heard = vi.fn();
    guard.subscribe(heard);
    guard.reveal();
    expect(fa.calls).toEqual(["settle"]);
    expect(fb.calls).toEqual(["settle", "problem"]);
    expect(document.activeElement).not.toBe(b);
    expect(heard).not.toHaveBeenCalled();
    off.forEach((o) => o());
  });

  it("leaves a disabled field alone", () => {
    const { form, a } = setup();
    const guard = smartSubmitGuard(form);
    const fa = field(a, { block: true });
    const off = guard.register(fa);
    a.disabled = true;
    guard.reveal();
    expect(fa.calls).toEqual([]);
    off();
  });
});
