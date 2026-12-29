/**
 * The import's rules: nothing is written before the reader has seen what the
 * file does, the button says how many are written, every step is read from its
 * own heading, and the rows that cannot be taken are never lost. The Atlas swaps
 * whole states and cannot show a sequence of props, so these tests rerender
 * the mounted screen the way a route's form actions do.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/svelte";
import type { ComponentProps } from "svelte";
import { posted } from "../../packages/svelte/src/lib/test-support/posted.test.helpers";
import Import from "../../packages/svelte/templates/import/Import.svelte";
import { states } from "../../packages/svelte/templates/import/fixtures";

type Props = ComponentProps<typeof Import>;

const spoken = vi.hoisted(() => [] as string[]);
vi.mock("../../packages/svelte/src/lib/a11y/announce", async (original) => ({
  ...(await original<object>()),
  announce: (message: string) => spoken.push(message),
}));

const sample = (): Record<string, Props> => states({ go: () => {} });
/** The screen in a state, with its posts taken over: what each one said. */
function open(state: string, more: Partial<Props> = {}) {
  const posts: object[] = [];
  const onact: Props["onact"] = (act, event) => {
    event.preventDefault();
    const post = posted(event.currentTarget as HTMLFormElement);
    posts.push({ act, ...Object.fromEntries(post) });
  };
  const props = { ...sample()[state]!, onact, ...more };
  return { posts, props, ...render(Import, { props }) };
}
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const step = () => screen.getAllByRole("heading", { level: 2 })[0]!;
const section = (name: string | RegExp) =>
  within(screen.getByRole("region", { name }));

afterEach(() => {
  cleanup();
  spoken.length = 0;
});

describe("import: what the file does", () => {
  it.each([
    ["choose", "Start with a file"],
    ["checking", "Checking the file"],
    ["default", "16 people can be imported"],
    ["nothing", "Nothing to import"],
    ["unusable", "No row can be imported"],
    ["importing", "Importing 16 people"],
    ["done", "16 people imported"],
  ])("says how it stands: %s", (state, words) => {
    open(state);
    expect(step().textContent).toContain(words);
  });

  it("offers no import where nothing would be written", () => {
    for (const state of ["nothing", "unusable"]) {
      open(state);
      expect(screen.queryByRole("button", { name: /^Import/ })).toBeNull();
      expect(
        screen.getByRole("link", { name: "Choose another file" }),
      ).not.toBeNull();
      cleanup();
    }
  });

  it("counts every row of the file once", () => {
    open("default");
    const total = screen.getByText("Rows in the file").closest("div")!;
    expect(total.textContent).toContain("80");
  });

  it("says a change in words, also where a value goes or comes", () => {
    open("default");
    const changed = section(/^Changed/);
    const said = (label: string, i = 0) =>
      changed
        .getAllByText(label)
        [i]!.nextElementSibling!.textContent!.replace(/\s+/g, " ")
        .trim();
    expect(said("Role")).toBe("from Member to Reviewer");
    expect(said("Phone", 1)).toBe("from empty to +49 30 555 0119");
    expect(said("Phone", 2)).toBe("from +49 40 555 0186 to empty");
  });

  it("shows the first rows, then all of them", async () => {
    open("default");
    const rows = () => section(/^New/).getAllByRole("listitem");
    expect(rows()).toHaveLength(5);
    const more = button("Show all 12");
    more.focus();
    await fireEvent.click(more);
    expect(rows()).toHaveLength(12);
    expect(document.activeElement).toBe(button("Show fewer"));
    await fireEvent.click(more);
    expect(rows()).toHaveLength(5);
  });

  it("says that it holds only the first rows of a large file", async () => {
    open("long");
    await fireEvent.click(button("Show the first 13"));
    expect(
      screen.queryByText("These are the first 13 of 12,408."),
    ).not.toBeNull();
  });
});

describe("import: its course", () => {
  it("posts what was looked at, once", async () => {
    const { posts, rerender } = open("default");
    const form = button("Import 16 people").closest("form")!;
    await fireEvent.click(button("Import 16 people"));
    expect(posts).toEqual([{ act: "import", check: "imp-2026-09-14" }]);
    await rerender({ pending: "import" });
    expect(form.isConnected).toBe(false);
    expect(screen.queryByRole("button", { name: /^Import/ })).toBeNull();
  });

  it("reads each step from its heading", async () => {
    const { props, rerender } = open("default");
    expect(document.activeElement).toBe(document.body);
    await rerender({ pending: "import" });
    expect(document.activeElement).toBe(step());
    expect(step().textContent).toBe("Importing 16 people");
    await rerender({
      pending: null,
      check: props.check,
      result: { added: 12, changed: 4 },
    });
    await waitFor(() =>
      expect(document.activeElement?.textContent).toContain(
        "16 people imported",
      ),
    );
  });

  it("goes back to the question when the import is refused, and says why once", async () => {
    const { rerender } = open("importing");
    const { check, refusal } = sample().refused!;
    await rerender({ pending: null, check, refusal });
    expect(document.activeElement).toBe(step());
    expect(spoken).toEqual([refusal!.message]);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(button("Import 16 people")).not.toBeNull();
  });

  it("goes back to the file field when the file cannot be used", async () => {
    const { rerender } = open("checking");
    const { refusal } = sample().unreadable!;
    await rerender({ pending: null, done: null, refusal });
    expect(screen.queryByText(refusal!.message)).not.toBeNull();
    const field = document.querySelector<HTMLInputElement>("input[type=file]")!;
    expect(document.activeElement).toBe(field);
  });

  it("keeps the rows that could not be taken", () => {
    open("done");
    const out = section(/^Not imported/);
    expect(out.getAllByRole("listitem")).toHaveLength(3);
    expect(
      out.getByRole("link", { name: "Download these rows to put right" }),
    ).not.toBeNull();
    expect(screen.queryByRole("region", { name: /^New/ })).toBeNull();
  });
});
