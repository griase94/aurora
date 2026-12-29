/**
 * The sectioned form's rules that only show over time: when the form counts
 * as unsaved, who is asked and what each answer does, what a submit and a
 * refusal do to that, and whose values the fields hold when the record under
 * them changes. The Atlas's fixtures swap whole states and cannot show a
 * sequence of props, so these tests type into the mounted screen and rerender
 * it the way a route's load and form action do.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { tick } from "svelte";
import type { ComponentProps } from "svelte";
import { loadIbanRegistry } from "@aurora/svelte/parse/iban";
import FormSectioned from "../../packages/svelte/templates/form-sectioned/FormSectioned.svelte";
import { states } from "../../packages/svelte/templates/form-sectioned/fixtures";

type Props = ComponentProps<typeof FormSectioned>;

const spoken = vi.hoisted(() => [] as string[]);
vi.mock("../../packages/svelte/src/lib/a11y/announce", async (original) => ({
  ...(await original<object>()),
  announce: (message: string) => spoken.push(message),
}));

const sample = () => states({ go: () => {} });
const stored = () => sample().default.person as { name: string; note: string };
const field = (name: string) =>
  document.querySelector<HTMLInputElement>(`[name="${name}"]`)!;
const type = (name: string, value: string) =>
  fireEvent.input(field(name), { target: { value } });
const cancel = () => screen.getByRole("link", { name: "Cancel" });
const question = () => screen.queryByText("Discard your changes?");
const button = (name: string) => screen.getByRole("button", { name });
/** A press on a link: true when nothing kept the browser from following it. */
const follows = (link: HTMLElement) => fireEvent.click(link);
/** Whether the browser would ask before the page is unloaded. */
function asksOnUnload() {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

afterEach(() => {
  cleanup();
  spoken.length = 0;
});

describe("form-sectioned: when the form counts as unsaved", () => {
  it("does not for a record nobody touched: every way out is open", async () => {
    const ondirty = vi.fn();
    render(FormSectioned, { props: { ...sample().default, ondirty } });
    await tick();
    expect(ondirty).not.toHaveBeenCalledWith(true);
    expect(asksOnUnload()).toBe(false);
    expect(await follows(cancel())).toBe(true);
    expect(question()).toBeNull();
  });

  it("does after a change, and not any more once it is typed back", async () => {
    const ondirty = vi.fn();
    render(FormSectioned, { props: { ...sample().default, ondirty } });
    await type("name", "Ayumi Hollowell-Reyes");
    expect(ondirty).toHaveBeenLastCalledWith(true);
    expect(asksOnUnload()).toBe(true);
    await type("name", stored().name);
    expect(ondirty).toHaveBeenLastCalledWith(false);
    expect(asksOnUnload()).toBe(false);
    expect(await follows(cancel())).toBe(true);
  });

  it("does for a page that arrives with a refused post, whose values are not stored", async () => {
    const ondirty = vi.fn();
    render(FormSectioned, { props: { ...sample().refused, ondirty } });
    await tick();
    expect(ondirty).toHaveBeenLastCalledWith(true);
    expect(field("email").value).toContain("imani.rookwood");
  });
});

describe("form-sectioned: the question before changes are lost", () => {
  it("is asked by Cancel and by the way back, and not by a press that opens another tab", async () => {
    render(FormSectioned, { props: sample().default });
    await type("name", "Ayumi Hollowell-Reyes");
    expect(await fireEvent.click(cancel(), { metaKey: true })).toBe(true);
    expect(question()).toBeNull();
    expect(await follows(cancel())).toBe(false);
    expect(question()).toBeTruthy();
    await fireEvent.click(button("Keep editing"));
    const back = screen.getByRole("link", { name: /Ayumi Hollowell/ });
    expect(await follows(back)).toBe(false);
    expect(question()).toBeTruthy();
  });

  it("keeps what was typed when the reader stays, and says so to the app", async () => {
    const onkeep = vi.fn();
    const ondiscard = vi.fn();
    render(FormSectioned, {
      props: { ...sample().default, onkeep, ondiscard },
    });
    await type("name", "Ayumi Hollowell-Reyes");
    await follows(cancel());
    await fireEvent.click(button("Keep editing"));
    expect(onkeep).toHaveBeenCalledOnce();
    expect(ondiscard).not.toHaveBeenCalled();
    expect(field("name").value).toBe("Ayumi Hollowell-Reyes");
  });

  it("gives the changes up before it leaves: the record's values, no longer unsaved, then the address", async () => {
    const calls: string[] = [];
    const props: Props = {
      ...sample().default,
      ondirty: (dirty) => calls.push(`dirty ${dirty}`),
      onkeep: () => calls.push("keep"),
      ondiscard: (to) => calls.push(`discard ${to}`),
    };
    render(FormSectioned, { props });
    await type("name", "Ayumi Hollowell-Reyes");
    await follows(cancel());
    await fireEvent.click(button("Discard changes"));
    await tick();
    expect(calls).toEqual([
      "dirty true",
      "dirty false",
      "discard /people/p-0031",
    ]);
    expect(field("name").value).toBe(stored().name);
    expect(asksOnUnload()).toBe(false);
  });

  it("is asked also where something before the screen keeps links from being followed", async () => {
    // The Atlas's frame does: it stops every link of a sample screen in the capture phase.
    const stop = (event: Event) => event.preventDefault();
    document.addEventListener("click", stop, true);
    try {
      render(FormSectioned, { props: sample().default });
      await type("name", "Ayumi Hollowell-Reyes");
      await follows(cancel());
      expect(question()).toBeTruthy();
    } finally {
      document.removeEventListener("click", stop, true);
    }
  });

  it("is asked for a navigation the app held back, and leads there", async () => {
    const ondiscard = vi.fn();
    const { rerender } = render(FormSectioned, {
      props: { ...sample().default, ondiscard },
    });
    await type("note", "Ask again in spring.");
    expect(question()).toBeNull();
    await rerender({ held: "/ledger" });
    expect(question()).toBeTruthy();
    await fireEvent.click(button("Discard changes"));
    expect(ondiscard).toHaveBeenCalledWith("/ledger");
  });
});

describe("form-sectioned: a submit and its answer", () => {
  it("ends the question for the post itself, and a refusal that comes back starts it again", async () => {
    const ondirty = vi.fn();
    const onsubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
    const { rerender } = render(FormSectioned, {
      props: { ...sample().default, ondirty, onsubmit },
    });
    // The IBAN field judges a stored value only once its registry, a lazy chunk, is in:
    // until then the value counts as half typed and would stop the submit.
    await loadIbanRegistry();
    await tick();
    await type("note", "Ask again in spring.");
    await fireEvent.submit(field("note").form!);
    expect(onsubmit).toHaveBeenCalledOnce();
    expect(ondirty).toHaveBeenLastCalledWith(false);
    expect(asksOnUnload()).toBe(false);
    await rerender({ saving: true });
    await rerender({
      saving: false,
      form: { message: "The changes could not be saved." },
    });
    expect(ondirty).toHaveBeenLastCalledWith(true);
    expect(field("note").value).toBe("Ask again in spring.");
  });

  it("asks again about what is typed after the press, whatever became of the post", async () => {
    const ondirty = vi.fn();
    const onsubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
    render(FormSectioned, {
      props: { ...sample().default, ondirty, onsubmit },
    });
    await loadIbanRegistry();
    await tick();
    await type("note", "Ask again in spring.");
    await fireEvent.submit(field("note").form!);
    expect(ondirty).toHaveBeenLastCalledWith(false);
    // No answer ever comes: the post was stopped, or the line dropped and the app said nothing.
    await type("note", "Ask again in summer.");
    expect(ondirty).toHaveBeenLastCalledWith(true);
    expect(asksOnUnload()).toBe(true);
  });

  it("does not ask while the answer is out: neither the end of `saving` nor the record loaded again starts it", async () => {
    const ondirty = vi.fn();
    const onsubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
    const { rerender } = render(FormSectioned, {
      props: { ...sample().default, ondirty, onsubmit },
    });
    await loadIbanRegistry();
    await tick();
    await type("note", "Ask again in spring.");
    await fireEvent.submit(field("note").form!);
    await rerender({ saving: true });
    await rerender({ saving: false });
    await rerender({ person: { ...stored() } });
    expect(ondirty).toHaveBeenLastCalledWith(false);
    expect(asksOnUnload()).toBe(false);
    expect(field("note").value).toBe("Ask again in spring.");
  });

  it("counts later changes again after a save that stays on the page", async () => {
    const ondirty = vi.fn();
    const onsubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
    const { rerender } = render(FormSectioned, {
      props: { ...sample().default, ondirty, onsubmit },
    });
    await loadIbanRegistry();
    await tick();
    await type("note", "Ask again in spring.");
    await fireEvent.submit(field("note").form!);
    // The app saved without leaving the page and hands in the record as stored now.
    await rerender({ person: { ...stored(), note: "Ask again in spring." } });
    expect(ondirty).toHaveBeenLastCalledWith(false);
    await type("note", "Ask again in summer.");
    expect(ondirty).toHaveBeenLastCalledWith(true);
  });

  it("lists of a refused save only what leads somewhere: an entry goes with its field", async () => {
    render(FormSectioned, { props: sample().refused });
    const entries = () =>
      document.querySelectorAll('[data-slot="error-summary-link"]').length;
    expect(entries()).toBe(2);
    // The refusal's own advice: a treasurer has no limit, and the field leaves the page.
    await fireEvent.change(
      document.querySelector('input[name="role"][value="treasurer"]')!,
    );
    expect(field("approvalLimitCents")).toBeNull();
    expect(entries()).toBe(1);
  });

  it("is answered by the fields while a required one is empty: a sentence under it, and the focus", async () => {
    const onsubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
    render(FormSectioned, { props: { ...sample().new, onsubmit } });
    await fireEvent.submit(field("name").form!);
    await tick();
    expect(onsubmit).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(field("name"));
    const said = field("name").getAttribute("aria-describedby")!;
    const lines = said
      .split(" ")
      .map((id) => document.getElementById(id)?.textContent ?? "");
    // That there is a sentence, not which: the words are the library's.
    expect(lines.join(" ").trim()).not.toBe("");
  });
});

describe("form-sectioned: whose values the fields hold", () => {
  it("keeps the reader's when the same record is loaded again", async () => {
    const props = sample().default;
    const { rerender } = render(FormSectioned, { props });
    await type("note", "Ask again in spring.");
    await rerender({ person: { ...props.person! } });
    expect(field("note").value).toBe("Ask again in spring.");
  });

  it("takes another record's when the screen stays and the person changes", async () => {
    const { rerender } = render(FormSectioned, { props: sample().default });
    await type("note", "Ask again in spring.");
    const other = sample().long.person as { name: string };
    await rerender({ person: other });
    expect(field("name").value).toBe(other.name);
    expect(field("note").value).not.toBe("Ask again in spring.");
  });

  it("takes the record's once it arrives after a load", async () => {
    const { rerender } = render(FormSectioned, { props: sample().loading });
    expect(document.querySelector("form")).toBeNull();
    await rerender({ loading: false, person: sample().default.person });
    expect(field("name").value).toBe(stored().name);
  });
});

describe("form-sectioned: loading again after a failure", () => {
  const { problem, ...empty } = sample().error!;
  /** As a browser does it: the pressed button has the focus, and takes it along when it goes. */
  async function tryAgain() {
    button("Try again").focus();
    await fireEvent.click(button("Try again"));
  }

  it("reads the page from its heading once the record is there", async () => {
    const { rerender } = render(FormSectioned, {
      props: { ...empty, problem, onretry: () => {} },
    });
    await tryAgain();
    await rerender({ problem: null, loading: true });
    await rerender({ loading: false, person: sample().default!.person });
    const head = screen.getByRole("heading", { level: 1 });
    expect(document.activeElement).toBe(head);
  });

  it("reads it from its heading when the person is gone, too", async () => {
    const { rerender } = render(FormSectioned, {
      props: { ...empty, problem, onretry: () => {} },
    });
    await tryAgain();
    await rerender({ problem: null, loading: true });
    await rerender({ loading: false, person: undefined });
    const head = screen.getByRole("heading", { level: 1 });
    expect(head.textContent).toContain("There is no person here");
    expect(document.activeElement).toBe(head);
  });

  it("reads it from its heading then even after a refused post", async () => {
    const { rerender } = render(FormSectioned, {
      props: {
        ...sample().refused!,
        person: undefined,
        problem,
        onretry: () => {},
      },
    });
    await tryAgain();
    await rerender({ problem: null, loading: true });
    await rerender({ loading: false });
    const head = screen.getByRole("heading", { level: 1 });
    expect(document.activeElement).toBe(head);
  });

  it("reads a second failure from its heading, and says it once", async () => {
    const { rerender } = render(FormSectioned, {
      props: { ...empty, problem, onretry: () => {} },
    });
    expect(document.activeElement).toBe(document.body);
    await tryAgain();
    await rerender({ problem: null, loading: true });
    await rerender({ loading: false, problem: { ...problem! } });
    const head = screen.getByRole("heading", { level: 1 });
    expect(head.textContent).toContain(problem!.title);
    expect(document.activeElement).toBe(head);
    expect(spoken).toEqual([problem!.description]);
    // The same failure once more is news once more.
    await tryAgain();
    await rerender({ problem: null, loading: true });
    await rerender({ loading: false, problem });
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { level: 1 }),
    );
    expect(spoken).toHaveLength(2);
  });

  it("takes no focus for a load the reader did not ask for after a second failure", async () => {
    const { rerender } = render(FormSectioned, {
      props: { ...empty, problem, onretry: () => {} },
    });
    await tryAgain();
    await rerender({ problem: null, loading: true });
    await rerender({ loading: false, problem: { ...problem! } });
    await rerender({ problem: null, person: sample().default!.person });
    expect(document.activeElement).toBe(document.body);
  });

  it("leaves the focus to the summary of a refused post", async () => {
    const { rerender } = render(FormSectioned, {
      props: {
        ...sample().refused!,
        person: undefined,
        problem,
        onretry: () => {},
      },
    });
    await tryAgain();
    await rerender({ problem: null, loading: true });
    await rerender({ loading: false, person: sample().default!.person });
    const head = screen.getByRole("heading", { level: 1 });
    expect(document.activeElement).not.toBe(document.body);
    expect(document.activeElement).not.toBe(head);
  });

  it("leaves the focus alone on a page that loads by itself", async () => {
    const { rerender } = render(FormSectioned, { props: sample().loading! });
    await rerender({ loading: false, person: sample().default!.person });
    expect(document.activeElement).toBe(document.body);
  });
});
