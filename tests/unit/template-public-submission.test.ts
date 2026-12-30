/**
 * The public form's rules that only show over time: when the server's word on
 * a field steps back and when it returns, and what a press says about the two
 * controls the screen judges itself, the receipt and the confirmation. The
 * Atlas's fixtures swap whole states and cannot show a second answer, so these
 * tests rerender the mounted screen the way an enhanced form action does.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/svelte";
import type { ComponentProps } from "svelte";
import PublicSubmission from "../../packages/svelte/templates/public-submission/PublicSubmission.svelte";
import { states } from "../../packages/svelte/templates/public-submission/fixtures";

type Props = ComponentProps<typeof PublicSubmission>;
type Answer = Extract<NonNullable<Props["form"]>, { ok: false }>;

const filled = () => states({ go: () => {} }).filled;
const refused = (errors: Answer["errors"]): Answer => ({
  ok: false,
  errors,
  values: { ...filled().values, consent: true },
});

const control = (id: string) => document.getElementById(id) as HTMLElement;
/** The field around a control: the summary on top lists the same sentence. */
const field = (id: string) =>
  within(
    control(id).closest<HTMLElement>(
      '[data-slot="field"], [data-slot="field-group"]',
    )!,
  );
const send = () =>
  fireEvent.click(screen.getByRole("button", { name: "Send claim" }));
const file = () =>
  document.querySelector<HTMLInputElement>('input[type="file"]')!;

afterEach(cleanup);

describe("public-submission: the server's word on a field", () => {
  const word = "Write the name the account runs on.";

  it("steps back from a plain field with the first edit", async () => {
    render(PublicSubmission, {
      props: { ...filled(), form: refused({ name: word }) },
    });
    expect(field("claim-name").queryByText(word)).not.toBeNull();
    expect(control("claim-name").getAttribute("aria-invalid")).toBe("true");
    await fireEvent.input(control("claim-name"), {
      target: { value: "Noor Castellan-Reyes" },
    });
    expect(field("claim-name").queryByText(word)).toBeNull();
    expect(control("claim-name").getAttribute("aria-invalid")).not.toBe("true");
  });

  it("returns under the confirmation when the next answer says the same", async () => {
    const errors = {
      consent: "Confirm this once more: the receipt has changed.",
    };
    const { rerender } = render(PublicSubmission, {
      props: { ...filled(), form: refused(errors) },
    });
    expect(field("claim-consent").queryByText(errors.consent)).not.toBeNull();
    await fireEvent.click(control("claim-consent"));
    expect(field("claim-consent").queryByText(errors.consent)).toBeNull();
    expect(control("claim-consent").getAttribute("aria-invalid")).not.toBe(
      "true",
    );
    await rerender({ form: refused(errors) });
    expect(field("claim-consent").queryByText(errors.consent)).not.toBeNull();
  });
});

describe("public-submission: a press on the button", () => {
  it("is stopped until the confirmation is ticked, and goes out after that", async () => {
    const onsubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
    render(PublicSubmission, { props: { ...filled(), onsubmit } });
    await send();
    expect(onsubmit).not.toHaveBeenCalled();
    expect(
      field("claim-consent").queryByText(
        "Confirm that you paid this yourself.",
      ),
    ).not.toBeNull();
    await fireEvent.click(control("claim-consent"));
    await send();
    expect(onsubmit).toHaveBeenCalledOnce();
  });

  it("asks for each gap in the form's own words, and takes a blank for a gap", async () => {
    render(PublicSubmission, {
      props: { ...filled(), values: { what: "  ", name: "", email: "" } },
    });
    await send();
    for (const [id, words] of [
      ["claim-what", "Say what you paid for."],
      ["claim-name", "Enter your full name."],
      ["claim-amount", "Enter the total."],
      ["claim-date", "Enter the date."],
      ["claim-email", "Enter your email address."],
      ["claim-iban", "Enter the IBAN we pay to."],
    ] as const)
      expect(field(id).queryByText(words)).not.toBeNull();
    expect(document.activeElement).toBe(control("claim-what"));
  });

  it("says that the confirmation is needed before anybody presses", () => {
    render(PublicSubmission, { props: filled() });
    expect(control("claim-consent")).toHaveProperty("required", true);
  });

  it("takes a receipt that was chosen before the script ran", () => {
    const early = new File(["made up"], "receipt.pdf", {
      type: "application/pdf",
    });
    const files = vi
      .spyOn(HTMLInputElement.prototype, "files", "get")
      .mockReturnValue([early] as unknown as FileList);
    render(PublicSubmission, { props: { ...filled(), proof: null } });
    files.mockRestore();
    expect(field("claim-proof").queryByText("receipt.pdf")).not.toBeNull();
    expect(file().validationMessage).toBe("");
  });

  it("hands the focus on when the file input steps behind the button", async () => {
    // Whoever tabbed to the file input before the script ran stands on it as the script starts.
    const early = vi
      .spyOn(document, "activeElement", "get")
      .mockImplementation(() => file());
    render(PublicSubmission, { props: { ...filled(), proof: null } });
    early.mockRestore();
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(control("claim-proof")),
    );
  });

  it("speaks the sentence that stands under the receipt, not another one", async () => {
    render(PublicSubmission, { props: { ...filled(), proof: null } });
    expect(file().validationMessage).toBe("Add the receipt.");
    const large = new File(["made up"], "scan.pdf", {
      type: "application/pdf",
    });
    Object.defineProperty(large, "size", { value: 11 * 1024 * 1024 });
    await fireEvent.change(file(), { target: { files: [large] } });
    const line = field("claim-proof").getByText(/too large/i);
    expect(file().validationMessage).toBe(line.textContent!.trim());
  });
});

describe("public-submission: what happens next", () => {
  it("stands at sending while the form is open, and at the check afterwards", () => {
    const steps = () => [...document.querySelectorAll('[aria-current="step"]')];
    const { unmount } = render(PublicSubmission, { props: filled() });
    expect(steps()).toHaveLength(1);
    expect(steps()[0]!.textContent).toContain("You send the claim");
    unmount();
    render(PublicSubmission, {
      props: states({ go: () => {} }).submitted,
    });
    expect(steps()).toHaveLength(1);
    expect(steps()[0]!.textContent).toContain("We check it");
  });

  it("puts the focus on the confirmation's title where it takes the form's place", async () => {
    const { submitted } = states({ go: () => {} });
    const onsubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
    const { rerender } = render(PublicSubmission, {
      props: { ...filled(), onsubmit },
    });
    await fireEvent.click(control("claim-consent"));
    await send();
    expect(onsubmit).toHaveBeenCalledOnce();
    await rerender(submitted!);
    const title = screen.getByRole("heading", { level: 1 });
    expect(title.textContent!.trim()).toBe("We have your claim");
    expect(document.activeElement).toBe(title);
  });
});
