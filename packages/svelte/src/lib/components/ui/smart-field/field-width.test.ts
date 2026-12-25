/**
 * `width` on the smart fields: the prop sets `--au-field-width` on the frame
 * (on the pair, for a postcode and its town), and `full` sets nothing, so a
 * width named around the field still applies. What the knob does to the boxes
 * is measured in `apps/docs/tests/kit/field-width.spec.ts`.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/svelte";
import type { Component } from "svelte";
import { fieldWidthKnob } from "../_shared/control-size.js";
import { DateField } from "../date-field/index.js";
import { EmailField } from "../email-field/index.js";
import { IbanField } from "../iban-field/index.js";
import { MoneyField } from "../money-field/index.js";
import { PostcodeCity } from "../postcode-city/index.js";
import { SmartField } from "./index.js";

afterEach(() => cleanup());

const SHELL = '[data-slot="smart-shell"]';
const date = { id: "f", name: "f", label: "Date" };
const FIELDS: [string, unknown, Record<string, unknown>, string][] = [
  [
    "SmartField",
    SmartField,
    { id: "f", label: "Code", validate: () => ({ verdict: "empty" }) },
    SHELL,
  ],
  ["MoneyField", MoneyField, { id: "f", label: "Amount", currency: "EUR" }, SHELL],
  ["EmailField", EmailField, { id: "f", label: "Email" }, SHELL],
  ["IbanField", IbanField, { id: "f", label: "IBAN" }, SHELL],
  ["DateField, smart engine", DateField, { ...date, engine: "smart" }, SHELL],
  [
    "DateField, mask engine",
    DateField,
    { ...date, engine: "mask" },
    '[data-slot="date-field"]',
  ],
  [
    "PostcodeCity",
    PostcodeCity,
    { idPrefix: "f" },
    '[data-slot="postcode-city"]',
  ],
];

describe.each(FIELDS)("%s", (_name, field, props, frame) => {
  const knob = (width?: string) => {
    const { container } = render(field as Component<Record<string, unknown>>, {
      props: { ...props, width },
    });
    const el = container.querySelector<HTMLElement>(frame)!;
    return el.style.getPropertyValue("--au-field-width").trim();
  };

  it("width sets the knob on the frame", () => {
    expect(knob("md")).toBe(fieldWidthKnob("md"));
  });

  it.each(["full", undefined])("%s sets none", (width) => {
    expect(knob(width)).toBe("");
  });
});

it("an IBAN's frame reads the knob with a floor, and a caller's own width still wins", () => {
  const classes = (props: Record<string, unknown>) => {
    const { container } = render(IbanField, {
      props: { id: "f", label: "IBAN", ...props },
    });
    const list = container.querySelector(SHELL)!.className.split(" ");
    cleanup();
    return list.filter((c) => c.startsWith("w-"));
  };
  expect(classes({})).toEqual([
    "w-[min(100%,max(var(--au-field-width,100%),var(--iban-floor)))]",
  ]);
  expect(classes({ class: "w-40" })).toEqual(["w-40"]);
});
