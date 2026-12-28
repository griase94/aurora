import { render, screen, fireEvent, waitFor } from "@testing-library/svelte";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { loadPopoverSurface } from "../popover/load-surface.svelte.js";
import Combobox from "./combobox.svelte";
import { fieldWidthKnob } from "../_shared/control-size.js";

// The list's surface loads once the page runs; here it is there from the start.
beforeAll(() => loadPopoverSurface());

const options = [
  { value: "a", label: "Alpha" },
  { value: "b", label: "Beta" },
  { value: "c", label: "Gamma" },
];

describe("ui/combobox", () => {
  it("filters by query and selects with keyboard (multiple)", async () => {
    const onValueChange = vi.fn();
    render(Combobox, {
      props: {
        options,
        value: [],
        multiple: true,
        onValueChange,
        placeholder: "Suchen…",
      },
    });

    await fireEvent.click(screen.getByRole("button"));
    const input = screen.getByRole("combobox");
    await fireEvent.input(input, { target: { value: "be" } });

    // "Alpha" + "Gamma" filtered out, only "Beta" matches.
    expect(screen.queryByText("Alpha")).toBeNull();
    expect(screen.queryByText("Gamma")).toBeNull();
    expect(screen.getByText("Beta")).toBeTruthy();

    await fireEvent.keyDown(input, { key: "ArrowDown" });
    await fireEvent.keyDown(input, { key: "Enter" });

    expect(onValueChange).toHaveBeenCalledWith(["b"]);
  });

  it("toggles selections and keeps the popover open in multiple mode", async () => {
    const onValueChange = vi.fn();
    render(Combobox, {
      props: { options, value: ["a"], multiple: true, onValueChange },
    });

    await fireEvent.click(screen.getByRole("button"));
    expect(screen.getByRole("combobox")).toBeTruthy();

    // Selecting "Beta" adds it while keeping "a".
    await fireEvent.click(screen.getByRole("option", { name: /Beta/ }));
    expect(onValueChange).toHaveBeenLastCalledWith(["a", "b"]);

    // Popover stays open: the listbox is still in the DOM.
    expect(screen.getByRole("listbox")).toBeTruthy();

    // Clicking an already-selected option toggles it off.
    await fireEvent.click(screen.getByRole("option", { name: /Alpha/ }));
    expect(onValueChange).toHaveBeenLastCalledWith(["b"]);
  });

  it("single mode selects one value and closes the popover", async () => {
    const onValueChange = vi.fn();
    render(Combobox, {
      props: { options, value: [], onValueChange, ariaLabel: "Kategorie" },
    });

    await fireEvent.click(screen.getByRole("button"));
    await fireEvent.click(screen.getByRole("option", { name: /Gamma/ }));

    expect(onValueChange).toHaveBeenCalledWith(["c"]);
    // Single mode closes on select.
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  });

  it("navigates with Home/End and selects with Enter", async () => {
    const onValueChange = vi.fn();
    render(Combobox, { props: { options, value: [], onValueChange } });

    await fireEvent.click(screen.getByRole("button"));
    const input = screen.getByRole("combobox");

    await fireEvent.keyDown(input, { key: "End" });
    await fireEvent.keyDown(input, { key: "Enter" });
    expect(onValueChange).toHaveBeenLastCalledWith(["c"]);
  });

  it("opens at the chosen option, and Enter there keeps the choice", async () => {
    const onValueChange = vi.fn();
    render(Combobox, { props: { options, value: ["b"], onValueChange } });
    await fireEvent.click(screen.getByRole("button"));
    const input = screen.getByRole("combobox");
    const chosen = screen.getByRole("option", { name: "Beta" });
    expect(input.getAttribute("aria-activedescendant")).toBe(chosen.id);
    await fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("a cursor moved back onto the chosen option still takes it back", async () => {
    const onValueChange = vi.fn();
    render(Combobox, { props: { options, value: ["b"], onValueChange } });
    await fireEvent.click(screen.getByRole("button"));
    const input = screen.getByRole("combobox");
    await fireEvent.keyDown(input, { key: "ArrowDown" });
    await fireEvent.keyDown(input, { key: "ArrowUp" });
    await fireEvent.keyDown(input, { key: "Enter" });
    expect(onValueChange).toHaveBeenLastCalledWith([]);
  });

  it("an unmoved Enter keeps the choice in a multiple list too", async () => {
    const onValueChange = vi.fn();
    render(Combobox, { props: { options, value: ["b"], multiple: true, onValueChange } });
    await fireEvent.click(screen.getByRole("button"));
    await fireEvent.keyDown(screen.getByRole("combobox"), { key: "Enter" });
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("renders a value that is listed twice", () => {
    const { container } = render(Combobox, {
      props: { options, value: ["a", "a"], multiple: true, name: "kind" },
    });
    expect(container.querySelectorAll('input[type="hidden"]')).toHaveLength(2);
  });

  it("submits each chosen value under `name`", () => {
    const { container } = render(Combobox, {
      props: { options, value: ["a", "c"], multiple: true, name: "kind" },
    });
    const sent = [...container.querySelectorAll<HTMLInputElement>('input[type="hidden"][name="kind"]')];
    expect(sent.map((i) => i.value)).toEqual(["a", "c"]);
  });

  it("closes on Escape", async () => {
    render(Combobox, { props: { options, value: [], onValueChange: vi.fn() } });

    await fireEvent.click(screen.getByRole("button"));
    expect(screen.getByRole("listbox")).toBeTruthy();
    await fireEvent.keyDown(screen.getByRole("combobox"), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  });

  it("joins a FieldGroup: id, invalid, describedby and disabled reach the trigger", () => {
    render(Combobox, {
      props: {
        options,
        value: [],
        id: "kat",
        "aria-invalid": true,
        "aria-describedby": "kat-error",
        disabled: true,
      },
    });
    const trigger = document.getElementById("kat")!;
    expect(trigger.dataset.slot).toBe("combobox-trigger");
    expect(trigger.getAttribute("aria-invalid")).toBe("true");
    expect(trigger.getAttribute("aria-describedby")).toBe("kat-error");
    expect(trigger.hasAttribute("disabled")).toBe(true);
  });

  it("inside a <label for>, a picked value joins the name: labelled by the trigger itself plus the value", () => {
    const { container } = render(Combobox, {
      props: { options, value: ["b"], id: "kat" },
    });
    const trigger = container.querySelector<HTMLElement>("#kat")!;
    const [self, valueRef] = (trigger.getAttribute("aria-labelledby") ?? "").split(" ");
    expect(self).toBe("kat");
    expect(document.getElementById(valueRef!)?.textContent?.trim()).toBe("Beta");
  });

  it("names nothing extra while nothing is picked, or when aria-label already carries the pick", () => {
    const empty = render(Combobox, { props: { options, value: [], id: "kat-a" } });
    expect(empty.container.querySelector("#kat-a")!.hasAttribute("aria-labelledby")).toBe(false);
    const named = render(Combobox, {
      props: { options, value: ["b"], id: "kat-b", "aria-label": "Kategorie" },
    });
    const trigger = named.container.querySelector("#kat-b")!;
    expect(trigger.hasAttribute("aria-labelledby")).toBe(false);
    expect(trigger.getAttribute("aria-label")).toBe("Kategorie: Beta");
  });

  it('treats aria-invalid="false" as valid: no attribute, no room for an icon', () => {
    const { container } = render(Combobox, {
      props: { options, value: [], id: "kat-ok", "aria-invalid": "false" },
    });
    const trigger = document.getElementById("kat-ok")!;
    expect(trigger.hasAttribute("aria-invalid")).toBe(false);
    const chevron = container.querySelector("[data-slot=combobox-trigger] svg")!;
    expect(chevron.getAttribute("class")).not.toContain("ms-6");
  });

  it("gives the active row the system selection pair and the list an edge in forced colours", async () => {
    render(Combobox, { props: { options, value: [] } });
    await fireEvent.click(screen.getByRole("button"));
    const active = await waitFor(() => document.querySelector("[data-slot=combobox-item][data-active]")!);
    expect(active.className).toContain("forced-colors:data-active:bg-[Highlight]");
    expect(active.className).toContain("forced-colors:data-active:text-[HighlightText]");
    // On open the search input has the focus and shows it; the option's own
    // ring comes with the first arrow key.
    expect(active.getAttribute("data-active")).toBe("pointer");
    await fireEvent.keyDown(screen.getByRole("combobox"), { key: "Home" });
    expect(active.getAttribute("data-active")).toBe("key");
    expect(active.className).toContain("data-[active=key]:focus-ring-inset");
    const content = document.querySelector("[data-slot=combobox-content]")!;
    // Transparent on screen; forced colours paint it.
    expect(content.className).toContain("outline! outline-transparent!");
  });

  it("the open list carries the field's name, not the placeholder's", async () => {
    const label = document.body.appendChild(document.createElement("label"));
    label.htmlFor = "category";
    label.textContent = "Kategorie";
    render(Combobox, { props: { options, value: [], id: "category" } });
    await fireEvent.click(screen.getByRole("button"));
    expect(screen.getByRole("combobox", { name: "Kategorie" })).toBeTruthy();
    expect(screen.getByRole("listbox", { name: "Kategorie" })).toBeTruthy();
    label.remove();
  });

  it("a search that finds nothing is said, once per time it happens", async () => {
    const said = () =>
      [...document.querySelectorAll('[aria-live="polite"]')]
        .map((region) => region.textContent)
        .join("");
    render(Combobox, {
      props: { options, value: [], emptyText: "Keine Kategorie gefunden" },
    });
    await fireEvent.click(screen.getByRole("button"));
    const input = screen.getByRole("combobox");
    await fireEvent.input(input, { target: { value: "be" } });
    expect(said()).not.toContain("Keine Kategorie gefunden");
    await fireEvent.input(input, { target: { value: "bez" } });
    await waitFor(() => expect(said()).toContain("Keine Kategorie gefunden"));
  });
  it("a list opened again after such a search says nothing of it", async () => {
    render(Combobox, {
      props: { options, value: [], emptyText: "Nichts mit diesen Buchstaben" },
    });
    const regions = () =>
      [...document.querySelectorAll('[aria-live="polite"]')];
    const said = () => regions().map((region) => region.textContent).join("");
    await fireEvent.click(screen.getByRole("button"));
    await fireEvent.input(screen.getByRole("combobox"), { target: { value: "bez" } });
    await waitFor(() => expect(said()).toContain("Nichts mit diesen Buchstaben"));
    await fireEvent.keyDown(screen.getByRole("combobox"), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("combobox")).toBeNull());
    regions().forEach((region) => (region.textContent = ""));
    await fireEvent.click(screen.getByRole("button"));
    await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(options.length));
    await new Promise((r) => setTimeout(r, 200));
    expect(said()).not.toContain("Nichts mit diesen Buchstaben");
  });
});

describe("ui/combobox size and width", () => {
  const trigger = (props: Record<string, unknown> = {}) => {
    const { container } = render(Combobox, { props: { options, value: ["a"], ...props } });
    return container.querySelector<HTMLButtonElement>('[data-slot="combobox-trigger"]')!;
  };
  const classes = (el: Element) => (el.getAttribute("class") ?? "").split(/\s+/);

  it("is md without a size, as every field", () => {
    const button = trigger();
    expect(button.dataset["size"]).toBe("md");
    expect(classes(button)).toContain("min-h-[calc(var(--au-control-h-md)*var(--field-box,1))]");
    expect(classes(button.querySelector("svg")!)).toContain("size-[min(1rem,16px)]");
    expect(button.style.getPropertyValue("--au-field-width")).toBe("");
  });

  it.each([
    ["sm", "size-[min(1rem,16px)]"],
    ["lg", "size-[min(1.25rem,20px)]"],
    ["xl", "size-[min(1.5rem,24px)]"],
  ] as const)("%s sets the least height and the chevron", (size, icon) => {
    const button = trigger({ size });
    expect(button.dataset["size"]).toBe(size);
    expect(classes(button)).toContain(`min-h-[calc(var(--au-control-h-${size})*var(--field-box,1))]`);
    // Neither the default's height nor its padding is left beside it.
    expect(button.className).not.toMatch(/control-h-md|h-control-md|text-lead/);
    expect(classes(button.querySelector("svg")!)).toContain(icon);
  });

  it.each([
    ["sm", "min(2.125rem,34px)", "1rem", "ms-6"],
    ["md", "min(2.25rem,36px)", "1rem", "ms-6"],
    ["lg", "min(2.75rem,44px)", "1.25rem", "ms-7"],
    ["xl", "min(3.25rem,52px)", "1.5rem", "ms-8"],
  ] as const)("%s: the alert icon has the chevron's size and clears it and the text", (size, end, icon, room) => {
    const button = trigger({ size, "aria-invalid": true });
    expect(classes(button)).toContain(`aria-invalid:bg-position-[right_${end}_center]`);
    expect(classes(button)).toContain(`aria-invalid:bg-size-[${icon}]`);
    expect(button.className.match(/(^| )aria-invalid:bg-size-/g)).toHaveLength(1);
    expect(classes(button.querySelector("svg")!)).toContain(room);
  });

  it("width sets --au-field-width on the trigger, which holds the chevron; full sets nothing", () => {
    expect(trigger({ width: "sm" }).style.getPropertyValue("--au-field-width")).toBe(fieldWidthKnob("sm"));
    expect(trigger({ width: "full" }).style.getPropertyValue("--au-field-width")).toBe("");
  });
});
