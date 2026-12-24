/**
 * A field that checks its value goes back with its form: the text, what the
 * page holds, what is posted and what was said about the old value.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { flushSync } from "svelte";
import { loadIbanRegistry } from "../iban-field/iban.js";
import { fixtureResolver } from "../postcode-city/postcode-fixture.js";
import Harness from "./FormReset.test.svelte";

vi.mock("../../../a11y/announce", () => ({ announce: () => {} }));

if (typeof Element !== "undefined") {
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    value: () => ({ finished: Promise.resolve(), cancel() {}, finish() {} }),
  });
}

const START = {
  money: "1250",
  amount: "8,00",
  day: "2026-03-15",
  mask: "2026-04-03",
  email: "marlene@example.org",
  iban: "DE89370400440532013000",
  plz: "80331",
  ort: "München",
};
const FIELDS = {
  money: "money",
  amount: "amount",
  day: "day",
  mask: "mask",
  email: "email",
  iban: "iban",
  plz: "home-postcode",
  ort: "home-city",
};
const EDITS: Record<keyof typeof FIELDS, string> = {
  money: "99,90",
  amount: "77,70",
  day: "24.12.2026",
  mask: "24.12.2026",
  email: "jan@example.org",
  iban: "AT611904300234573201",
  plz: "20095",
  ort: "Hamburg",
};

const field = (key: keyof typeof FIELDS) =>
  document.getElementById(FIELDS[key]) as HTMLInputElement;
const form = () => screen.getByTestId("form") as HTMLFormElement;
const held = () => JSON.parse(screen.getByTestId("held").textContent!);
/**
 * What a submit sends. happy-dom fires no `formdata` (browsers do), so the
 * event is dispatched here, on the entries a browser collects.
 */
const posted = () => {
  const formData = new FormData();
  for (const el of form().elements) {
    if (!(el instanceof HTMLInputElement) || !el.name) continue;
    if (el.disabled || el.closest("fieldset[disabled]")) continue;
    formData.append(el.name, el.value);
  }
  form().dispatchEvent(Object.assign(new Event("formdata"), { formData }));
  return Object.fromEntries(formData.entries());
};
const texts = () =>
  Object.fromEntries(
    (Object.keys(FIELDS) as (keyof typeof FIELDS)[]).map((key) => [
      key,
      field(key).value,
    ]),
  );
async function settle() {
  await new Promise((r) => setTimeout(r, 20));
  flushSync();
}

/** Every text replaced by another, the way each engine hears it. */
async function editAll() {
  for (const key of Object.keys(FIELDS) as (keyof typeof FIELDS)[]) {
    const el = field(key);
    el.focus();
    el.setSelectionRange(0, el.value.length);
    if (key === "mask" || key === "ort")
      await fireEvent.input(el, { target: { value: EDITS[key] } });
    else
      el.dispatchEvent(
        new InputEvent("beforeinput", {
          inputType: "insertText",
          data: EDITS[key],
          cancelable: true,
          bubbles: true,
        }),
      );
    flushSync();
    el.blur();
    await settle();
  }
}

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

describe("a form reset", () => {
  it("brings every field back to what it started with", async () => {
    render(Harness, { props: { start: START } });
    await settle();
    const before = { texts: texts(), held: held(), posted: posted() };
    expect(before.posted).toMatchObject({ money: "1250", amount: "800" });
    await editAll();
    expect(held()).toMatchObject({ money: 9990, day: "2026-12-24" });
    expect(posted()).toMatchObject({ amount: "7770", mask: "2026-12-24" });
    form().reset();
    await settle();
    expect(texts()).toEqual(before.texts);
    expect(held()).toEqual(before.held);
    expect(posted()).toEqual(before.posted);
  });

  it("empties a field that started empty, and posts nothing of the old value", async () => {
    render(Harness, { props: {} });
    await settle();
    const before = { held: held(), posted: posted() };
    await editAll();
    form().reset();
    await settle();
    expect(new Set(Object.values(texts()))).toEqual(new Set([""]));
    expect(held()).toEqual(before.held);
    expect(posted()).toEqual(before.posted);
  });

  it("leaves a value the page writes in its own reset listener", async () => {
    render(Harness, { props: { start: START, onreset: () => 500 } });
    await settle();
    await editAll();
    form().reset();
    await settle();
    expect(held().money).toBe(500);
    expect(field("money").value).toBe("5,00");
  });

  it("takes back what a refused submit said", async () => {
    render(Harness, { props: { required: true } });
    await settle();
    await fireEvent.submit(form());
    await settle();
    expect(field("money").getAttribute("aria-invalid")).toBe("true");
    form().reset();
    await settle();
    expect(field("money").getAttribute("aria-invalid")).not.toBe("true");
  });
});

describe("what a field was given, and not what it made of it", () => {
  it("a town the postcode brought is there again", async () => {
    render(Harness, {
      props: { start: { plz: "80331" }, resolvePostcode: fixtureResolver },
    });
    await settle();
    expect(field("ort").value).toBe("München");
    form().reset();
    await settle();
    expect(field("ort").value).toBe("München");
    expect(held().ort).toBe("München");

    const plz = field("plz");
    plz.focus();
    plz.setSelectionRange(0, plz.value.length);
    plz.dispatchEvent(
      new InputEvent("beforeinput", {
        inputType: "insertText",
        data: "20095",
        cancelable: true,
        bubbles: true,
      }),
    );
    plz.blur();
    await settle();
    expect(field("ort").value).toBe("Hamburg");
    form().reset();
    await settle();
    expect(texts()).toMatchObject({ plz: "80331", ort: "München" });
    expect(posted()).toMatchObject({ plz: "80331", ort: "München" });
  });

  it("a stored IBAN the registry would refuse stays as it was stored", async () => {
    await loadIbanRegistry();
    const iban = "89370400440532013000";
    render(Harness, { props: { start: { iban } } });
    await settle();
    expect(held().iban).toBe(iban);
    form().reset();
    await settle();
    expect(field("iban").value.replace(/\s/g, "")).toBe(iban);
    expect(held().iban).toBe(iban);
    expect(posted().iban).toBe(iban);
  });

  it("the page holds the first values again when the form closes with its reset", async () => {
    render(Harness, { props: { start: START, closes: true } });
    await settle();
    const before = held();
    await editAll();
    expect(held()).not.toEqual(before);
    form().reset();
    await settle();
    expect(screen.queryByTestId("form")).toBeNull();
    expect(held()).toEqual(before);
  });
});

describe("a disabled field posts nothing, whichever engine draws it", () => {
  it.each([
    ["by itself", { disabled: true }],
    ["by the group around it", { inDisabledGroup: true }],
  ])("%s", async (_, props) => {
    render(Harness, { props: { start: START, ...props } });
    await settle();
    expect(posted()).toEqual({});
  });
});
