/**
 * `requiredMessage`: a form says in its own words what an empty press misses,
 * under every kind of field, in the guard's list and in the browser's validity.
 */
import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { tick } from "svelte";
import { smartSubmitGuard } from "./submit-guard.js";
import RequiredMessage from "./RequiredMessage.test.svelte";

afterEach(() => cleanup());

const WORDS = [
  "Which street?",
  "What was it for?",
  "How much was it?",
  "How much is the deposit?",
  "How much comes back?",
  "On which day?",
  "Until which day?",
  "Which account?",
  "Where do we write to?",
  "Who paid?",
  "Who sends it?",
  // No words of its own: the shared sentence, and the group's.
  "We still need this.",
  "Choose one option.",
];

it("lists every gap in the form's own words", async () => {
  const { container } = render(RequiredMessage);
  await tick();
  const gaps = smartSubmitGuard(container.querySelector("form")!).gaps();
  expect(gaps.map((g) => g.message)).toEqual(WORDS);
});

it("shows each one under its field after a refused submit", async () => {
  const { container } = render(RequiredMessage);
  await tick();
  const form = container.querySelector("form")!;
  smartSubmitGuard(form);
  await fireEvent.submit(form);
  await tick();
  for (const words of WORDS) expect(form.textContent).toContain(words);
  expect(form.textContent).not.toContain("Not this one.");
});

it("follows words that change while the form stands", async () => {
  const { container, rerender } = render(RequiredMessage);
  await tick();
  await rerender({ whoPaid: "Wer hat bezahlt?" });
  const words = smartSubmitGuard(container.querySelector("form")!)
    .gaps()
    .map((g) => g.message);
  expect(words).toContain("Wer hat bezahlt?");
  expect(words).not.toContain("Who paid?");
});
