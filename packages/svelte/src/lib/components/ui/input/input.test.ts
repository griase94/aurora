import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup, fireEvent, screen } from "@testing-library/svelte";
import Input from "./input.svelte";
import InputBind from "./InputBind.test.svelte";

afterEach(cleanup);

const frameOf = (c: HTMLElement) => c.querySelector('[data-slot="input"]') as HTMLElement;

describe("Input: what lands on the frame", () => {
  it("class, style (custom properties included) and hidden land on the frame, not the native input", () => {
    const { container } = render(Input, {
      props: { class: "w-40", style: "--phrase-ch: 8; color: red", hidden: true },
    });
    const frame = frameOf(container);
    const input = container.querySelector("input")!;
    expect(frame.className).toContain("w-40");
    expect(frame.style.getPropertyValue("--phrase-ch").trim()).toBe("8");
    expect(frame.style.color).toBe("red");
    expect(frame.hidden).toBe(true);
    expect(input.hasAttribute("style")).toBe(false);
    expect(input.hasAttribute("hidden")).toBe(false);
  });

  it("frameProps.hidden hides the frame when Input's own hidden is not set", () => {
    const { container } = render(Input, { props: { frameProps: { hidden: true } } });
    expect(frameOf(container).hidden).toBe(true);
  });

  it("frameProps.style and style merge on the frame", () => {
    const { container } = render(Input, {
      props: { style: "--a: 1", frameProps: { style: "--b: 2" } },
    });
    const frame = frameOf(container);
    expect(frame.style.getPropertyValue("--a").trim()).toBe("1");
    expect(frame.style.getPropertyValue("--b").trim()).toBe("2");
  });
});

describe("Input: type=number keeps Svelte's number binding", () => {
  it("binds a number, and null once cleared", async () => {
    render(InputBind, { props: { type: "number" } });
    const input = screen.getByTestId("field") as HTMLInputElement;
    input.value = "42";
    await fireEvent.input(input);
    expect(screen.getByTestId("out").textContent).toBe("number:42");
    input.value = "";
    await fireEvent.input(input);
    expect(screen.getByTestId("out").textContent).toBe("object:null");
  });

  it("never writes back a number the field already shows (typing 0.05 keeps its 0.0)", async () => {
    render(InputBind, { props: { type: "number" } });
    const input = screen.getByTestId("field") as HTMLInputElement;
    // A browser reports the half-typed "0." as "" (null): the "" step stands in for it.
    for (const typed of ["0", "", "0.0", "0.05"]) {
      input.value = typed;
      await fireEvent.input(input);
      expect(input.value).toBe(typed);
    }
    expect(screen.getByTestId("out").textContent).toBe("number:0.05");
  });

  it("a text field binds a string", async () => {
    render(InputBind, { props: { type: "text" } });
    const input = screen.getByTestId("field") as HTMLInputElement;
    input.value = "42";
    await fireEvent.input(input);
    expect(screen.getByTestId("out").textContent).toBe("string:42");
  });
});

describe("Input: pending and clear", () => {
  it("the pending announcer is a plain polite status, never aria-busy (a busy region is not spoken)", () => {
    const { container } = render(Input, { props: { pending: true } });
    const live = container.querySelector('[data-slot="input-announcer"]')!;
    expect(live.getAttribute("role")).toBe("status");
    expect(live.hasAttribute("aria-busy")).toBe(false);
    expect(live.textContent).not.toBe("");
  });

  it("pressing the clear button does not take focus from the input", async () => {
    const { container } = render(Input, { props: { value: "x", clearable: true } });
    const clear = container.querySelector('[data-slot="input-clear"]')!;
    const down = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    clear.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
  });
});
