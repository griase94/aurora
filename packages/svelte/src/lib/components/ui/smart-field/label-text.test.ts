import { describe, expect, it } from "vitest";
import { accessibleLabelText } from "./label-text.js";

function label(html: string): Element {
  const el = document.createElement("label");
  el.innerHTML = html;
  return el;
}

describe("accessibleLabelText", () => {
  it("keeps the space between the name and FieldGroup's „optional“", () => {
    expect(
      accessibleLabelText(
        label('<span>E-Mail</span><span data-slot="field-optional">optional</span>'),
      ),
    ).toBe("E-Mail optional");
  });

  it("leaves out what is hidden from a screen reader", () => {
    expect(accessibleLabelText(label('<span>IBAN</span><span aria-hidden="true">*</span>'))).toBe(
      "IBAN",
    );
  });

  it("leaves out the control a label stands around", () => {
    expect(
      accessibleLabelText(label('Kategorie <button type="button">Material</button>')),
    ).toBe("Kategorie");
  });

  it("reads plain text as it stands", () => {
    expect(accessibleLabelText(label("Betrag"))).toBe("Betrag");
  });
});
