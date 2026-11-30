import { describe, expect, it } from "vitest";
import { render } from "@testing-library/svelte";
import IbanText from "./IbanText.svelte";

describe("IbanText", () => {
  it("reads as the paper format, groups of four with breakable spaces between them", () => {
    const { container } = render(IbanText, {
      props: { value: "DE89370400440532013000" },
    });
    const text = container.querySelector("[data-slot=iban-text]")!;
    expect(text.textContent).toBe("DE89 3704 0044 0532 0130 00");
    // each group is one unbreakable run, so a line breaks only between groups
    const groups = [...text.querySelectorAll(".whitespace-nowrap")].map((g) => g.textContent);
    expect(groups).toEqual(["DE89", "3704", "0044", "0532", "0130", "00"]);
  });
});
