import { describe, it, expect, afterEach, vi } from "vitest";
import { render, cleanup, fireEvent } from "@testing-library/svelte";
import CopyField from "./CopyField.svelte";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("CopyField onCopiedChange", () => {
  it("reports true once, not again on a second copy while the check shows", async () => {
    vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
    const onCopiedChange = vi.fn();
    const { container } = render(CopyField, { props: { value: "DE00", label: "IBAN", onCopiedChange } });
    const button = container.querySelector("button")!;
    await fireEvent.click(button);
    await fireEvent.click(button);
    await Promise.resolve();
    expect(onCopiedChange.mock.calls).toEqual([[true]]);
  });
});
