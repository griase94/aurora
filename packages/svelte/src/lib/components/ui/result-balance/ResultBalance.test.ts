import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup, screen } from "@testing-library/svelte";
import CheckIcon from "@lucide/svelte/icons/check";
import ResultBalance from "./ResultBalance.svelte";

afterEach(() => cleanup());

describe("ResultBalance", () => {
  it("shows a long subtitle in full: it wraps, never cut", () => {
    const subtitle =
      "Alexandra-Katharina Musterfrau-Beispielhausen, alexandra.katharina@example.org";
    render(ResultBalance, {
      props: { title: "Done", subtitle, rows: [{ label: "Rows", value: 3, icon: CheckIcon }] },
    });
    const p = screen.getByTestId("result-balance-subtitle");
    expect(p.textContent!.trim()).toBe(subtitle);
    expect(p.className).toContain("break-words");
    expect(p.className).not.toMatch(/truncate|ellipsis|line-clamp|nowrap/);
    expect(screen.getByText("Done").className).toContain("break-words");
    expect(screen.getByText("Rows").className).toContain("break-words");
  });
});
