import { describe, it, expect, afterEach, vi } from "vitest";
import { render, cleanup, screen, fireEvent } from "@testing-library/svelte";
import { AURORA_CONTEXT_KEY, createAuroraContext } from "../_shared/aurora-context.js";
import GateLine from "./GateLine.svelte";

afterEach(() => cleanup());

// `DEFAULT_OPTIONS` is gone — both real callers pass their own, so the default
// had zero users outside this file and quietly invited a third answer.
const OPTIONS = [
  { value: "beleg", label: "Beleg hochladen" },
  { value: "verzicht", label: "Verzicht begründen" },
];

describe("GateLine", () => {
  it("renders the Beleg / Verzicht segments as a radiogroup", () => {
    render(GateLine, {
      props: { label: "Beleg", value: "beleg", options: OPTIONS },
    });
    expect(screen.getByRole("radiogroup")).toBeTruthy();
    const radios = screen.getAllByRole("radio");
    expect(radios.length).toBe(2);
    expect(screen.getByText("Beleg hochladen")).toBeTruthy();
    expect(screen.getByText("Verzicht begründen")).toBeTruthy();
  });

  it("draws its chosen segment with the app's edge", () => {
    render(GateLine, {
      props: { label: "Beleg", value: "beleg", options: OPTIONS },
      context: new Map([[AURORA_CONTEXT_KEY, createAuroraContext({ segmentChip: "plain" })]]),
    });
    expect(screen.getByRole("radiogroup").className).toContain("[--_segment-edge:transparent]");
  });

  it("gives the selected option the only tab stop", () => {
    render(GateLine, {
      props: { label: "Beleg", value: "beleg", options: OPTIONS },
    });
    const [first, second] = screen.getAllByRole("radio");
    expect(first!.getAttribute("tabindex")).toBe("0");
    expect(second!.getAttribute("tabindex")).toBe("-1");
  });

  it("ArrowRight moves selection AND focus to the next option", async () => {
    const onValueChange = vi.fn();
    render(GateLine, {
      props: { label: "Beleg", value: "beleg", options: OPTIONS, onValueChange },
    });
    await fireEvent.keyDown(screen.getByRole("radiogroup"), {
      key: "ArrowRight",
    });
    const verzicht = screen.getByRole("radio", { name: "Verzicht begründen" });
    expect(verzicht.getAttribute("aria-checked")).toBe("true");
    expect(document.activeElement).toBe(verzicht);
  });

  it("ArrowLeft/Up/Down move backwards on both axes", async () => {
    render(GateLine, {
      props: { label: "Beleg", value: "verzicht", options: OPTIONS },
    });
    const group = screen.getByRole("radiogroup");
    await fireEvent.keyDown(group, { key: "ArrowLeft" });
    const beleg = screen.getByRole("radio", { name: "Beleg hochladen" });
    expect(beleg.getAttribute("aria-checked")).toBe("true");
    expect(document.activeElement).toBe(beleg);

    await fireEvent.keyDown(group, { key: "ArrowDown" });
    const verzicht = screen.getByRole("radio", { name: "Verzicht begründen" });
    expect(verzicht.getAttribute("aria-checked")).toBe("true");
    await fireEvent.keyDown(group, { key: "ArrowUp" });
    expect(
      screen
        .getByRole("radio", { name: "Beleg hochladen" })
        .getAttribute("aria-checked"),
    ).toBe("true");
  });

  it("wraps at both ends", async () => {
    render(GateLine, {
      props: { label: "Beleg", value: "verzicht", options: OPTIONS },
    });
    const group = screen.getByRole("radiogroup");
    await fireEvent.keyDown(group, { key: "ArrowRight" });
    expect(
      screen
        .getByRole("radio", { name: "Beleg hochladen" })
        .getAttribute("aria-checked"),
    ).toBe("true");
    await fireEvent.keyDown(group, { key: "ArrowLeft" });
    expect(
      screen
        .getByRole("radio", { name: "Verzicht begründen" })
        .getAttribute("aria-checked"),
    ).toBe("true");
  });

  it("Home/End jump to the first/last option, focus included", async () => {
    render(GateLine, {
      props: { label: "Beleg", value: "beleg", options: OPTIONS },
    });
    const group = screen.getByRole("radiogroup");
    await fireEvent.keyDown(group, { key: "End" });
    const verzicht = screen.getByRole("radio", { name: "Verzicht begründen" });
    expect(verzicht.getAttribute("aria-checked")).toBe("true");
    expect(document.activeElement).toBe(verzicht);

    await fireEvent.keyDown(group, { key: "Home" });
    const beleg = screen.getByRole("radio", { name: "Beleg hochladen" });
    expect(beleg.getAttribute("aria-checked")).toBe("true");
    expect(document.activeElement).toBe(beleg);
  });

  it("marks the active segment and fires onValueChange on switch", async () => {
    const onValueChange = vi.fn();
    render(GateLine, {
      props: { label: "Beleg", value: "beleg", options: OPTIONS, onValueChange },
    });
    const verzicht = screen.getByText("Verzicht begründen").closest("button")!;
    expect(verzicht.getAttribute("aria-checked")).toBe("false");
    await fireEvent.click(verzicht);
    expect(onValueChange).toHaveBeenCalledWith("verzicht");
  });

  it("the deprecated onChange still hears a switch, and neither fires for the chosen option", async () => {
    const onValueChange = vi.fn();
    const onChange = vi.fn();
    render(GateLine, {
      props: { label: "Beleg", value: "beleg", options: OPTIONS, onValueChange, onChange },
    });
    await fireEvent.click(screen.getByRole("radio", { name: "Beleg hochladen" }));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    await fireEvent.click(screen.getByRole("radio", { name: "Verzicht begründen" }));
    expect(onValueChange.mock.calls).toEqual([["verzicht"]]);
    expect(onChange.mock.calls).toEqual([["verzicht"]]);
  });

  it("invariant: the unsatisfied readout speaks the shared gate grammar", () => {
    render(GateLine, {
      props: {
        label: "Beleg",
        value: "beleg",
        options: OPTIONS,
        status: { ok: false, text: "Fehlt noch: ein Beleg oder ein Verzicht." },
      },
    });
    const readout = screen.getByRole("status");
    expect(readout.getAttribute("data-ok")).toBe("false");
    expect(readout.dataset.grammar).toBe("meta");
    expect(readout.className).toContain("text-meta");
    expect(readout.className).not.toContain("severity-critical");
  });

  it("the readout carries the canon's icon", () => {
    const { container } = render(GateLine, {
      props: {
        label: "Beleg",
        value: "beleg",
        options: OPTIONS,
        status: { ok: false, text: "Fehlt noch: ein Beleg oder ein Verzicht." },
      },
    });
    // The whole point of the merge: this surface had no state icon, the canon
    // has one, and now there is only one surface.
    expect(
      container.querySelector('[data-slot="gate-readout"] svg'),
    ).toBeTruthy();
  });

  it("keeps data-slot and data-ok", () => {
    const { container } = render(GateLine, {
      props: {
        label: "Beleg",
        value: "beleg",
        options: OPTIONS,
        status: { ok: true, text: "Bereit." },
      },
    });
    const readout = container.querySelector('[data-slot="gate-readout"]');
    expect(readout).toBeTruthy();
    expect(readout!.getAttribute("data-ok")).toBe("true");
  });

  it("readout flips green (the success family) when the gate is satisfied", () => {
    render(GateLine, {
      props: {
        label: "Beleg",
        value: "beleg",
        options: OPTIONS,
        status: { ok: true, text: "Bereit — Beleg hochgeladen." },
      },
    });
    const readout = screen.getByRole("status");
    expect(readout.getAttribute("data-ok")).toBe("true");
    // Ink is the AA reading tone of the success family (--sev-success-text),
    // not the vibrant fill. "Complete" is a state, not the Einnahme booking
    // type (toolkit form-fields moved it off --type-einnahme).
    expect(readout.className).toContain("text-severity-success-text");
    expect(readout.className).not.toContain("einnahme");
  });
});
