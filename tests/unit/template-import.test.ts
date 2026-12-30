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
import { flushSync, type ComponentProps } from "svelte";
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
  vi.restoreAllMocks();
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

  it.each([
    [0, 0, "The file has no rows under its headings."],
    [1, 0, "Put the row right in your file and choose the file again."],
    [
      1,
      2,
      "Put the row right in your file and choose the file again. Everyone else in the file is already here.",
    ],
    [0, 1, "Everyone in the file is already here, just as the file has them."],
  ])(
    "says why nothing can be written: %i wrong, %i the same",
    (out, same, words) => {
      const { check } = sample().unusable!;
      const problems = { count: out, rows: check!.problems.rows.slice(0, out) };
      open("unusable", { check: { ...check!, unchanged: same, problems } });
      expect(screen.queryByText(words)).not.toBeNull();
    },
  );

  it("speaks of one row to download in the singular", () => {
    const { check } = sample().unusable!;
    const problems = {
      ...check!.problems,
      count: 1,
      rows: check!.problems.rows.slice(0, 1),
    };
    open("unusable", { check: { ...check!, problems } });
    expect(
      screen.queryByText(
        "Put the row right in your file, or download it here, and choose the file again.",
      ),
    ).not.toBeNull();
  });

  it("asks for another file where this one has no rows", () => {
    const { check } = sample().nothing!;
    open("nothing", { check: { ...check!, unchanged: 0 } });
    expect(screen.queryByRole("link", { name: "See all people" })).toBeNull();
    expect(
      screen.getByRole("link", { name: "Choose another file" }),
    ).not.toBeNull();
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
    expect(said("Phone", 2)).toBe("from empty to +49 30 555 0119");
    // What is lost comes first, and the card says that there is something.
    expect(said("Phone")).toBe("+49 40 555 0186 removed");
    expect(changed.getByText("+49 40 555 0186").closest("del")).not.toBeNull();
    expect(
      screen.queryByText("One value is removed, see Changed."),
    ).not.toBeNull();
  });

  it("shows the first rows, then all of them", async () => {
    open("default");
    // Every row is in the page, for a reader without script; the later ones are hidden by class.
    const rows = () =>
      section(/^New/)
        .getAllByRole("listitem")
        .filter((row) => !row.className.includes("hidden noscript:"));
    expect(section(/^New/).getAllByRole("listitem")).toHaveLength(12);
    expect(rows()).toHaveLength(5);
    const more = button("Show all 12 new people");
    more.focus();
    await fireEvent.click(more);
    expect(rows()).toHaveLength(12);
    expect(document.activeElement).toBe(button("Show fewer new people"));
    await fireEvent.click(more);
    expect(rows()).toHaveLength(5);
  });

  it("says that it holds only the first rows of a large file", async () => {
    open("long");
    await fireEvent.click(button("Show 8 more new people"));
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
    // The second press of a double click, before the app has said that the post is on its way.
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

  it("reads what the check came to, although its heading had the focus before", async () => {
    const { rerender } = open("checking");
    await rerender({ pending: null, done: null });
    await rerender({ pending: "check" });
    const before = step();
    expect(document.activeElement).toBe(before);
    await rerender({ pending: null, check: sample().default!.check });
    // The same element would keep the focus and be silent.
    expect(step()).not.toBe(before);
    expect(document.activeElement).toBe(step());
    expect(step().textContent).toBe("16 people can be imported");
  });

  it("says a refusal that comes after the wait has ended, and a second one", async () => {
    const { rerender } = open("importing");
    await rerender({ pending: null, done: null });
    const { refusal } = sample().refused!;
    await rerender({ refusal });
    expect(spoken).toEqual([`Nothing was imported. ${refusal!.message}`]);
    await rerender({ pending: "import" });
    await rerender({ pending: null });
    expect(spoken).toHaveLength(1);
    await rerender({ refusal: { ...refusal!, message: "Once more." } });
    expect(spoken).toEqual([
      `Nothing was imported. ${refusal!.message}`,
      "Nothing was imported. Once more.",
    ]);
  });

  it("does not show an answered refusal again", async () => {
    const { rerender } = open("refused");
    expect(screen.queryByText("Nothing was imported")).not.toBeNull();
    await fireEvent.click(button("Import 16 people"));
    await rerender({ pending: "import" });
    await rerender({ pending: null });
    expect(screen.queryByText("Nothing was imported")).toBeNull();
    expect(spoken).toHaveLength(1);
  });

  it("reads a page that a refused post has loaded from what was refused", () => {
    const { props } = open("refused");
    expect(document.activeElement).toBe(step());
    expect(spoken).toEqual([`Nothing was imported. ${props.refusal!.message}`]);
    cleanup();
    open("unreadable");
    expect(document.activeElement).toBe(
      document.querySelector("input[type=file]"),
    );
  });

  it("says why nothing was imported when what was checked is gone", () => {
    const { refusal } = sample().refused!;
    open("choose", { refusal });
    expect(screen.queryByText("Nothing was imported")).not.toBeNull();
    expect(screen.queryByText(refusal!.message)).not.toBeNull();
    expect(spoken).toEqual([`Nothing was imported. ${refusal!.message}`]);
  });

  it("starts afresh for another file", async () => {
    const { rerender } = open("choose");
    const input = () =>
      document.querySelector<HTMLInputElement>("input[type=file]")!;
    const file = new File(["Name,Email"], "people.csv", { type: "text/csv" });
    await fireEvent.change(input(), { target: { files: [file] } });
    expect(screen.queryAllByText(/people/).length).toBeGreaterThan(0);
    expect(document.body.textContent).toContain("Replace");
    await rerender({ check: sample().default!.check });
    await fireEvent.click(button("Show all 12 new people"));
    await rerender({ check: undefined });
    expect(document.body.textContent).not.toContain("Replace");
    await rerender({ check: { ...sample().default!.check!, id: "next" } });
    expect(button("Show all 12 new people")).not.toBeNull();
  });

  /** Puts a file into the field, as the browser's picker does. */
  async function choose() {
    const input = document.querySelector<HTMLInputElement>("input[type=file]")!;
    const file = new File(["Name,Email"], "people.csv", { type: "text/csv" });
    await fireEvent.change(input, { target: { files: [file] } });
  }

  it("waits for a file, and leads to the field until there is one", async () => {
    const { posts } = open("choose");
    const check = button("Check the file");
    expect(check.getAttribute("aria-disabled")).toBe("true");
    await fireEvent.click(check);
    expect(posts).toHaveLength(0);
    expect(document.activeElement).toBe(
      document.querySelector("input[type=file]"),
    );
    await choose();
    expect(check.getAttribute("aria-disabled")).not.toBe("true");
    expect(screen.queryByText("Choose a file first.")).toBeNull();
  });

  it("keeps the file when the check came to nothing", async () => {
    const { rerender } = open("choose");
    await choose();
    await rerender({ pending: "check" });
    await rerender({ pending: null });
    expect(document.body.textContent).toContain("Replace");
    expect(button("Check the file").getAttribute("aria-disabled")).not.toBe(
      "true",
    );
  });

  it("takes a press again when a post that was to load the page never did", async () => {
    let now = performance.now();
    vi.spyOn(performance, "now").mockImplementation(() => now);
    const acts: string[] = [];
    open("default", { onact: (act) => acts.push(act) });
    const form = button("Import 16 people").closest("form")!;
    await fireEvent.submit(form);
    await fireEvent.submit(form);
    expect(acts).toEqual(["import"]);
    now += 10_001;
    await fireEvent.submit(form);
    expect(acts).toEqual(["import", "import"]);
  });

  it.each([
    ["choose", "check", "Checking the file"],
    ["default", "import", "Importing 16 people"],
  ] as const)(
    "keeps the form until the browser has sent it: %s",
    async (state, act, words) => {
      // `pending` is set, and the post is left to the browser: it sends no form that has left the page.
      const { rerender } = open(state);
      await rerender({ onact: () => void rerender({ pending: act }) });
      const form = document.querySelector("form")!;
      form.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      );
      // What the page has become when the browser reads the form: `fireEvent` would come back later.
      flushSync();
      expect(form.isConnected).toBe(true);
      await waitFor(() => expect(step().textContent).toBe(words));
      expect(form.isConnected).toBe(false);
    },
  );

  it("works as plain posts", () => {
    open("choose");
    const file = document.querySelector<HTMLInputElement>("input[type=file]")!;
    expect(file.name).toBe("file");
    expect(file.form!.method.toLowerCase()).toBe("post");
    expect(file.form!.enctype).toBe("multipart/form-data");
    expect(file.form!.getAttribute("action")).toBe("?/check");
    cleanup();
    open("default");
    const form = button("Import 16 people").closest("form")!;
    expect(form.method.toLowerCase()).toBe("post");
    expect(form.getAttribute("action")).toBe("?/import");
  });

  it("goes back to the question when the import is refused, and says why once", async () => {
    const { rerender } = open("importing");
    const { check, refusal } = sample().refused!;
    await rerender({ pending: null, check, refusal });
    expect(document.activeElement).toBe(step());
    expect(spoken).toEqual([`Nothing was imported. ${refusal!.message}`]);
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
      out.getByRole("link", { name: "Download all 3 rows to put right" }),
    ).not.toBeNull();
    expect(screen.queryByRole("region", { name: /^New/ })).toBeNull();
  });
});
