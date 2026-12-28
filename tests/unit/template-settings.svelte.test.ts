/**
 * The settings page's rules about saving: each rule by itself, a switch that
 * turns back when it is refused, a dialog that stays until its value is
 * saved, and the one act that asks first. The Atlas swaps whole states and
 * cannot show a sequence of props, so these tests rerender the mounted screen
 * the way a route's load and form action do.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { tick, type ComponentProps } from "svelte";
import { posted } from "../../packages/svelte/src/lib/test-support/posted.test.helpers";
import Settings from "../../packages/svelte/templates/settings/Settings.svelte";
import type { Rule } from "../../packages/svelte/templates/settings/claim-rules";
import { states } from "../../packages/svelte/templates/settings/fixtures";

type Props = ComponentProps<typeof Settings>;

const spoken = vi.hoisted(() => [] as string[]);
vi.mock("../../packages/svelte/src/lib/a11y/announce", async (original) => ({
  ...(await original<object>()),
  announce: (message: string) => spoken.push(message),
}));

const sample = (): Record<string, Props> => states({ go: () => {} });
/** The screen in a state, with its posts taken over: what each one said. */
function open(state: string, more: Partial<Props> = {}) {
  const posts: string[] = [];
  const onsave: Props["onsave"] = (_rule, event) => {
    event.preventDefault();
    const post = posted(event.currentTarget as HTMLFormElement);
    const { rule, ...said } = Object.fromEntries(post);
    // Nothing but the contract, and everything in it once.
    expect([...post.keys()]).toEqual(["rule", ...Object.keys(said)]);
    posts.push(`${rule}=${Object.values(said).join(" ")}`);
  };
  const props = { ...sample()[state]!, onsave, ...more };
  return { posts, props, ...render(Settings, { props }) };
}
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const press = (name: string | RegExp) => fireEvent.click(button(name));
const rule = (name: string | RegExp) =>
  screen.getByRole<HTMLInputElement>("switch", { name });
/** Turns a switch, and waits for the post that follows once the page has caught up. */
async function turn(name: string | RegExp) {
  await fireEvent.click(rule(name));
  await tick();
}
/** A dialog that closes is still there for a moment: open is what its `data-state` says. */
const dialog = () => screen.queryByRole("dialog");

afterEach(() => {
  cleanup();
  spoken.length = 0;
});

describe("settings: a switch", () => {
  it("posts its rule and the new state the moment it is turned, and nothing else", async () => {
    const { posts } = open("default");
    await turn(/^A receipt/);
    await turn(/^A category/);
    expect(posts).toEqual(["receiptRequired=on", "categoryRequired=off"]);
  });

  it("keeps where it was turned to until the answer has come", async () => {
    const { props, rerender } = open("default");
    await turn(/^A receipt/);
    await rerender({ saving: ["receiptRequired"] });
    expect(rule(/^A receipt/).checked).toBe(true);
    await rerender({
      saving: [],
      rules: { ...props.rules!, receiptRequired: true },
    });
    expect(rule(/^A receipt/).checked).toBe(true);
  });

  it("turns back when the save is refused, and says why", async () => {
    const { rerender } = open("default");
    await turn(/^A receipt/);
    await rerender({ saving: ["receiptRequired"] });
    await rerender({
      saving: [],
      refusal: { ok: false, rule: "receiptRequired", message: "Not today." },
    });
    expect(rule(/^A receipt/).checked).toBe(false);
    expect(screen.queryByText("Not today.")).not.toBeNull();
  });

  it("turns back without a word when no answer came, also where the app changes one list in place", async () => {
    const saving = $state<Rule[]>([]);
    open("default", { saving });
    await turn(/^A receipt/);
    saving.push("receiptRequired");
    await tick();
    expect(rule(/^A receipt/).checked).toBe(true);
    saving.splice(0);
    await tick();
    expect(rule(/^A receipt/).checked).toBe(false);
  });

  it("drops the reason once it is turned again, although the app still holds it", async () => {
    const { props, rerender } = open("refused");
    expect(screen.queryByText(/^This was not saved/)).not.toBeNull();
    expect(screen.queryByRole("link", { name: /^Give each/ })).not.toBeNull();
    await turn(/^A category/);
    await rerender({ rules: { ...props.rules!, categoryRequired: true } });
    expect(rule(/^A category/).checked).toBe(true);
    expect(screen.queryByText(/^This was not saved/)).toBeNull();
    expect(screen.queryByRole("link", { name: /^Give each/ })).toBeNull();
  });

  it("is not turned back by the answer to another one, whether the app says what it saves or not", async () => {
    for (const says of [true, false]) {
      const { props, rerender, unmount } = open("default");
      await turn(/^A receipt/);
      await turn(/^A category/);
      if (says)
        await rerender({ saving: ["receiptRequired", "categoryRequired"] });
      await rerender({
        saving: says ? ["receiptRequired"] : [],
        rules: { ...props.rules!, categoryRequired: false },
      });
      expect(rule(/^A receipt/).checked).toBe(true);
      expect(rule(/^A category/).checked).toBe(false);
      // And a refusal alone is an answer too.
      await rerender({
        saving: [],
        refusal: { ok: false, rule: "receiptRequired", message: "Not today." },
      });
      expect(rule(/^A receipt/).checked).toBe(false);
      unmount();
    }
  });
});

describe("settings: a value", () => {
  it("changes in its dialog, which closes once the answer has come", async () => {
    const { posts, props, rerender } = open("default");
    await press("Change: Payout day");
    await fireEvent.click(screen.getByRole("radio", { name: /^Every second/ }));
    await press("Save");
    expect(posts).toEqual(["payoutDay=fortnightly"]);
    await rerender({ saving: ["payoutDay"] });
    expect(dialog()?.dataset.state).toBe("open");
    await rerender({ rules: { ...props.rules!, payoutDay: "fortnightly" } });
    expect(dialog()?.dataset.state).toBe("open");
    await rerender({ saving: [] });
    await vi.waitFor(() => expect(dialog()).toBeNull());
    expect(screen.queryByText("Every second Friday")).not.toBeNull();
  });

  it("keeps the dialog open when the value is refused, or when no answer came", async () => {
    const { rerender } = open("default");
    await press("Change: Payout day");
    await fireEvent.click(screen.getByRole("radio", { name: /^Every second/ }));
    await press("Save");
    await rerender({ saving: ["payoutDay"] });
    await rerender({ saving: [] });
    expect(dialog()?.dataset.state).toBe("open");
    await press("Save");
    await rerender({
      rules: { ...sample().default!.rules! },
      refusal: { ok: false, rule: "payoutDay", message: "A payout runs." },
    });
    expect(dialog()?.dataset.state).toBe("open");
    expect(screen.queryByText("A payout runs.")).not.toBeNull();
  });

  it("stays open when a value that was not changed is refused", async () => {
    const { rerender } = open("default");
    await press("Change: Payout day");
    await press("Save");
    await rerender({ saving: ["payoutDay"] });
    await rerender({
      saving: [],
      refusal: { ok: false, rule: "payoutDay", message: "A payout runs." },
    });
    await tick();
    expect(dialog()!.textContent).toContain("A payout runs.");
    // The answer to another rule takes the refusal's place: that says nothing about this one.
    await fireEvent.click(screen.getByRole("radio", { name: /^Every second/ }));
    await rerender({ refusal: null });
    await tick();
    expect(dialog()?.dataset.state).toBe("open");
    expect(
      screen.getByRole<HTMLInputElement>("radio", { name: /^Every second/ })
        .checked,
    ).toBe(true);
  });

  it("is not taken for saved by the answer to another rule", async () => {
    const { props, rerender } = open("default");
    await turn(/^A receipt/);
    await rerender({ saving: ["receiptRequired"] });
    await press("Change: Payout day");
    await fireEvent.click(screen.getByRole("radio", { name: /^Every second/ }));
    await press("Save");
    await rerender({ saving: ["receiptRequired", "payoutDay"] });
    await rerender({
      saving: ["payoutDay"],
      rules: { ...props.rules!, receiptRequired: true },
    });
    // Its own save ends without an answer: what was picked is still there.
    await rerender({ saving: [] });
    expect(dialog()?.dataset.state).toBe("open");
    expect(
      screen.getByRole<HTMLInputElement>("radio", { name: /^Every second/ })
        .checked,
    ).toBe(true);
  });

  it("starts without the old reason when it is opened again", async () => {
    open("value-refused");
    const reason = /^2 claims wait for their second approval/;
    expect(screen.queryByText(reason)).not.toBeNull();
    await press("Cancel");
    await vi.waitFor(() => expect(dialog()).toBeNull());
    await press("Change: Second approval");
    expect(dialog()?.dataset.state).toBe("open");
    expect(screen.queryByText(reason)).toBeNull();
    expect(
      screen.getByRole<HTMLInputElement>("textbox", { name: /^Amount/ }).value,
    ).toMatch(/^1.?000/);
  });

  it("counts one day as one", () => {
    open("default", {
      rules: { ...sample().default!.rules!, latestAfterDays: 1 },
    });
    expect(screen.queryByText("1 day")).not.toBeNull();
  });

  it("keeps one that was set elsewhere among the choices", async () => {
    const rules = { ...sample().default!.rules!, latestAfterDays: 1_095 };
    const { posts } = open("default", { rules });
    await press("Change: Time to claim");
    await press("Save");
    expect(posts).toEqual(["latestAfterDays=1095"]);
  });

  it("posts an amount as cents, and none without one", async () => {
    const { posts, unmount } = open("default");
    await press("Change: Second approval");
    await press("Save");
    expect(posts).toEqual(["secondApprovalFromCents=amount 100000"]);
    unmount();
    const loose = open("loose");
    await press("Change: Second approval");
    await fireEvent.click(
      screen.getByRole("radio", { name: /^From a certain/ }),
    );
    await press("Save");
    expect(loose.posts).toEqual([]);
    expect(dialog()?.dataset.state).toBe("open");
    await fireEvent.click(screen.getByRole("radio", { name: /^Never/ }));
    await press("Save");
    expect(loose.posts).toEqual(["secondApprovalFromCents=none"]);
  });

  it("opens where a link leads to it, also after a load, and goes back to its row", async () => {
    const { rerender } = open("editing", { rules: undefined });
    expect(dialog()).toBeNull();
    await rerender({ rules: sample().editing!.rules });
    expect(dialog()?.dataset.state).toBe("open");
    await press("Cancel");
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(button("Change: Payout day")),
    );
  });

  it("opens again with what was typed when the page comes back with a refusal", () => {
    const { posts } = open("value-refused");
    expect(dialog()?.dataset.state).toBe("open");
    expect(
      screen.getByRole<HTMLInputElement>("textbox", { name: /^Amount/ }).value,
    ).toMatch(/^5.?000/);
    expect(posts).toEqual([]);
  });
});

describe("settings: closing the form", () => {
  it("asks first, and opening it again does not", async () => {
    const { posts, unmount } = open("default");
    await press(/^Close the form/);
    expect(posts).toEqual([]);
    expect(screen.queryByText(/^Nobody can send a claim/)).not.toBeNull();
    await press("Close the form");
    expect(posts).toEqual(["formOpen=off"]);
    unmount();
    const closed = open("closed");
    await press("Open the form");
    expect(closed.posts).toEqual(["formOpen=on"]);
  });

  it("takes the question back when somebody else closed it meanwhile", async () => {
    const { posts, props, rerender } = open("default");
    await press(/^Close the form/);
    await rerender({ rules: { ...props.rules!, formOpen: false } });
    await vi.waitFor(() =>
      expect(screen.queryByText(/^Nobody can send a claim/)).toBeNull(),
    );
    expect(posts).toEqual([]);
  });

  it("says why it was refused, and still offers it", async () => {
    open("default", {
      refusal: { ok: false, rule: "formOpen", message: "A payout runs." },
    });
    expect(screen.queryByText("A payout runs.")).not.toBeNull();
    expect(button(/^Close the form/)).not.toBeNull();
  });
});

describe("settings: only to look at", () => {
  it("shows every rule and offers nothing to change", async () => {
    const { posts } = open("read-only", { edit: "payoutDay" });
    expect(screen.queryByRole("button", { name: /^Change/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /form/ })).toBeNull();
    expect(dialog()).toBeNull();
    // How each one stands is a word, for the rules that are on or off as well.
    expect(screen.queryAllByRole("switch")).toHaveLength(0);
    for (const word of ["Optional", "Required", "On", "Every Friday"])
      expect(screen.queryByText(word), word).not.toBeNull();
    expect(posts).toEqual([]);
  });
});

describe("settings: a failure", () => {
  const problem = () => ({ ...sample().error!.problem! });
  const head = () => screen.getByRole("heading", { level: 1 });

  it("is quiet when the page opens with it, and spoken after each try of the reader's", async () => {
    const { rerender } = open("error", { onretry: () => {} });
    expect(spoken).toEqual([]);
    await press("Try again");
    expect(spoken).toEqual([]);
    await rerender({ problem: problem() });
    await tick();
    expect(document.activeElement).toBe(head());
    expect(spoken).toEqual([problem().description]);
  });

  it("asks for the page's own address when the app loads nothing itself, without the mark of a post", async () => {
    const before = location.href;
    history.replaceState(null, "", "/settings/claims?edit=payoutDay&/save");
    const assign = vi.spyOn(location, "assign").mockImplementation(() => {});
    open("error", { onretry: undefined });
    await press("Try again");
    expect(assign).toHaveBeenCalledExactlyOnceWith(
      `${location.origin}/settings/claims?edit=payoutDay`,
    );
    assign.mockRestore();
    history.replaceState(null, "", before);
  });

  it("speaks the same failure again when a load stood in between", async () => {
    const same = problem();
    const { rerender } = open("error", { problem: same, onretry: () => {} });
    await press("Try again");
    await rerender({ problem: null });
    await rerender({ problem: same });
    await tick();
    expect(spoken).toEqual([same.description]);
  });

  it("puts the focus on the heading once the rules are there", async () => {
    const { rerender } = open("error", { onretry: () => {} });
    await press("Try again");
    await rerender({ problem: null, rules: sample().default!.rules });
    await tick();
    expect(document.activeElement).toBe(head());
    expect(head().textContent).toContain("Rules for claims");
    expect(spoken).toEqual([]);
  });

  it("does so after a load of its own too, and leaves a later failure alone", async () => {
    const { rerender } = open("error", { onretry: () => {} });
    await press("Try again");
    await rerender({ problem: null, rules: undefined });
    await rerender({ rules: sample().default!.rules });
    await tick();
    expect(document.activeElement).toBe(head());
    head().blur();
    await rerender({ rules: undefined });
    await rerender({ problem: problem() });
    await tick();
    expect(document.activeElement).toBe(document.body);
    expect(spoken).toEqual([]);
  });
});
