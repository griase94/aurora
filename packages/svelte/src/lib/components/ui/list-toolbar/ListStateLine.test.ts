/**
 * ListStateLine contract („Zeile 2" of a list head).
 *
 * The line has two SHAPES — removable chips in the wide form, one sentence in the phone form —
 * and the thing worth guarding is which parts exist once and which exist per
 * shape. `toolbar-state-reset` resolving to two elements would break every
 * strict locator that reaches for it, and that is the failure this file is
 * here to catch.
 */
import { render, screen, cleanup, fireEvent } from "@testing-library/svelte";
import { describe, it, expect, vi, afterEach, beforeAll, afterAll } from "vitest";
import Harness from "./ListStateLine.test.svelte";
import { setAuroraFallback } from "../_shared/aurora-context.js";
import { deFallback } from "../../../locales/de/index.js";

// These tests pin the German copy of the reference configuration.
beforeAll(() => setAuroraFallback(deFallback));
afterAll(() => setAuroraFallback());

afterEach(cleanup);

describe("ListStateLine", () => {
  it("carries exactly ONE reset button across both shapes", () => {
    render(Harness, { props: { resultCount: 3, totalCount: 7 } });
    expect(screen.getAllByTestId("toolbar-state-reset")).toHaveLength(1);
  });

  it("reads the N-von-M comparison when the page can say both", () => {
    render(Harness, { props: { resultCount: 3, totalCount: 7 } });
    expect(screen.getByTestId("toolbar-result-meta").textContent).toContain(
      "3 von 7",
    );
  });

  it("omits the meta — not just its text — when a count is missing", () => {
    // A page that knows its filters but not its total still has a state line;
    // it just has nothing to compare. An empty span would spend its own gap.
    render(Harness, { props: { resultCount: 3, totalCount: undefined } });
    expect(screen.queryByTestId("toolbar-result-meta")).toBeNull();
    expect(screen.getByTestId("toolbar-state")).toBeTruthy();
  });

  it("announces the reading politely — filtering is a keystroke", () => {
    render(Harness, { props: { resultCount: 3, totalCount: 7 } });
    const meta = screen.getByTestId("toolbar-result-meta");
    expect(meta.getAttribute("aria-live")).toBe("polite");
    expect(meta.getAttribute("aria-atomic")).toBe("true");
  });

  it("makes the phone band a button ONLY when there is a surface to open", () => {
    const onEdit = vi.fn();
    render(Harness, { props: { resultCount: 3, totalCount: 7, onEdit } });
    expect(screen.getByTestId("toolbar-state-edit")).toBeTruthy();
    cleanup();
    // No filter sections → the band is plain text. A button that opens
    // nothing is worse than no button.
    render(Harness, { props: { resultCount: 3, totalCount: 7 } });
    expect(screen.queryByTestId("toolbar-state-edit")).toBeNull();
  });

  it("puts the whole reading in the phone band, with the full form in `title`", () => {
    render(Harness, {
      props: {
        resultCount: 3,
        totalCount: 7,
        summaryText: "Sphäre: Ideeller Bereich +2",
        sumLabel: "270,00 €",
        onEdit: () => {},
      },
    });
    const band = screen.getByTestId("toolbar-state-edit");
    expect(band.getAttribute("title")).toBe(
      "3 von 7 · Sphäre: Ideeller Bereich +2 · 270,00 €",
    );
  });

  it("runs onReset from the one reset button", async () => {
    const onReset = vi.fn();
    render(Harness, { props: { resultCount: 3, totalCount: 7, onReset } });
    await fireEvent.click(screen.getByTestId("toolbar-state-reset"));
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it("shows the chips a page hands it, and none when it hands none", () => {
    render(Harness, { props: { resultCount: 3, totalCount: 7, withChips: true } });
    expect(screen.getByTestId("chip-content")).toBeTruthy();
    cleanup();
    render(Harness, { props: { resultCount: 3, totalCount: 7 } });
    expect(screen.queryByTestId("chip-content")).toBeNull();
  });
});

describe("ListStateLine — empty collection", () => {
  it("shows no „0 von 0“ when the collection itself is empty", () => {
    render(Harness, { props: { resultCount: 0, totalCount: 0 } });
    expect(screen.queryByText(/0 von 0/)).toBeNull();
    cleanup();
  });
});
