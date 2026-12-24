import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import Host from "./Stepper.test.svelte";

afterEach(() => cleanup());

const ROWS = [
  { value: "check", label: "Check" },
  { value: "confirm", label: "Confirm" },
  { value: "close", label: "Close" },
];

describe("opening a step", () => {
  it("sets the value and reports it once", async () => {
    const onValueChange = vi.fn();
    const { getByRole, getByTestId } = render(Host, { props: { rows: ROWS, value: "close", interactive: true, onValueChange } });
    await fireEvent.click(getByRole("button", { name: /Check/ }));
    expect(getByTestId("held").textContent).toBe("check");
    expect(onValueChange.mock.calls).toEqual([["check"]]);
    // The step the course stands at changes nothing.
    await fireEvent.click(getByRole("button", { name: /Check/ }));
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it("reports nothing when the caller refuses", async () => {
    const onValueChange = vi.fn();
    const { getByRole, getByTestId } = render(Host, {
      props: { rows: ROWS, value: "close", interactive: true, refuse: true, onValueChange },
    });
    await fireEvent.click(getByRole("button", { name: /Check/ }));
    expect(getByTestId("held").textContent).toBe("close");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("names a button by its label and state, and describes it by its lines", () => {
    const rows = [{ value: "check", label: "Check", state: "blocked" as const, word: "1 receipt missing" }, ...ROWS.slice(1)];
    const { getByRole } = render(Host, { props: { rows, value: "confirm", interactive: true } });
    const described = getByRole("button", { name: "Check" }).getAttribute("aria-describedby")!;
    expect(document.getElementById(described)?.textContent).toContain("1 receipt missing");
    expect(getByRole("button", { name: "Confirm", current: "step" })).toBeTruthy();
  });
});

describe("the line under a one-line bar", () => {
  const shown = () => document.querySelector("[data-shown]")!.textContent!.replace(/\s+/g, " ").trim();
  const bar = { rows: ROWS, value: "close", interactive: true, layout: "bar" as const };

  it("names the step under the pointer or in focus, then the current one again", async () => {
    const { getByRole } = render(Host, { props: bar });
    expect(shown()).toBe("Step 3 of 3 Close");
    const check = getByRole("button", { name: /Check/ });
    await fireEvent.pointerEnter(check);
    expect(shown()).toBe("Step 1 of 3 Check");
    await fireEvent.pointerLeave(check);
    expect(shown()).toBe("Step 3 of 3 Close");
    await fireEvent.focus(check);
    expect(shown()).toBe("Step 1 of 3 Check");
    await fireEvent.blur(check);
    expect(shown()).toBe("Step 3 of 3 Close");
  });
});
