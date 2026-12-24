/**
 * The index list's rules that only show over time: where a refused approval is
 * said once claims have left the screen or the person has, and which Escape
 * ends the selection on a phone. The Atlas's fixtures answer a press the same
 * way every time, so these tests answer it themselves.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/svelte";
import type { ComponentProps } from "svelte";
import { tick } from "svelte";
import { createListQuery } from "../../packages/svelte/src/lib/components/ui/list-query/index";
import { toast } from "../../packages/svelte/src/lib/components/ui/toast/index";
import IndexList from "../../packages/svelte/templates/index-list/IndexList.svelte";
import {
  CLAIMS_LIST,
  claimsContext,
  type Claim,
} from "../../packages/svelte/templates/index-list/claims-list";
import { states } from "../../packages/svelte/templates/index-list/fixtures";

type Props = ComponentProps<typeof IndexList>;
const PAGE = new URL("https://claims.invalid/claims");

/**
 * The list with its first three waiting claims picked. A server answers it, so
 * that a reload can bring other rows; the fixtures' own query computes them.
 */
function picking(): Props {
  const props = states({ go: () => {} }).selecting!;
  const query = createListQuery<Claim>(
    CLAIMS_LIST,
    PAGE,
    props.query.get().result,
    { ctx: claimsContext(props.today), navigate: () => {} },
  );
  return { ...props, query };
}

/** An approval that is answered when the test says so. */
function answers() {
  let answer: (ok: boolean) => void = () => {};
  const onapprove = vi.fn(
    () => new Promise<boolean>((resolve) => (answer = resolve)),
  );
  return {
    onapprove,
    async say(ok: boolean) {
      answer(ok);
      // The promise's answer, then what the screen makes of it.
      await Promise.resolve();
      await Promise.resolve();
      await tick();
    },
  };
}

/** What a reload does when somebody else settled the first claim meanwhile. */
async function lose(props: Props) {
  const { result } = props.query.get();
  props.query.update(PAGE, {
    ...result,
    rows: result.rows.slice(1),
  });
  await tick();
}

// The foot is there at every width and hidden by CSS, which this DOM does not
// apply: each test reads the bar of the width it answers for.
const foot = () =>
  within(
    document.querySelector<HTMLElement>('[data-slot="sticky-action-bar"]')!,
  );
const SAID = "Not approved";
const TOAST = "3 claims not approved. Try again from the list.";

let critical: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  // A phone: the widths the screen asks for are answered as one would.
  vi.spyOn(window, "matchMedia").mockImplementation(
    (media: string) =>
      ({
        matches: /max-width|width </.test(media),
        media,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }) as MediaQueryList,
  );
  critical = vi.spyOn(toast, "critical").mockReturnValue("");
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("index-list: a refused approval", () => {
  it("is said beside the button and in no toast, until the next try", async () => {
    const { onapprove, say } = answers();
    render(IndexList, { props: { ...picking(), onapprove } });
    const press = () =>
      fireEvent.click(foot().getByRole("button", { name: "Approve 3 claims" }));
    await press();
    await say(false);
    expect(foot().getByRole("alert").textContent).toContain(SAID);
    expect(critical).not.toHaveBeenCalled();
    await press();
    expect(onapprove).toHaveBeenCalledTimes(2);
    expect(foot().queryByText(SAID)).toBeNull();
  });

  it("moves to a toast when a reload takes one of its claims off the screen", async () => {
    const { onapprove, say } = answers();
    const props = { ...picking(), onapprove };
    render(IndexList, { props });
    await fireEvent.click(
      foot().getByRole("button", { name: "Approve 3 claims" }),
    );
    await say(false);
    await lose(props);
    expect(
      foot().getByRole("button", { name: "Approve 2 claims" }),
    ).toBeTruthy();
    expect(foot().queryByText(SAID)).toBeNull();
    expect(critical).toHaveBeenCalledOnce();
    expect(critical.mock.calls[0]![0]).toBe(TOAST);
  });

  it("stays while its claims do, whatever else the list says", async () => {
    const { onapprove, say } = answers();
    const props = picking();
    // One more was picked before the rows came, and is not among them.
    const picked = [...props.picked!, "cl-elsewhere"];
    render(IndexList, { props: { ...props, picked, onapprove } });
    await fireEvent.click(
      foot().getByRole("button", { name: "Approve 3 claims" }),
    );
    await say(false);
    props.query.update(PAGE, props.query.get().result);
    await tick();
    expect(foot().getByRole("alert").textContent).toContain(SAID);
    expect(critical).not.toHaveBeenCalled();
  });

  it("is said in a toast when a claim left before the answer came", async () => {
    const { onapprove, say } = answers();
    const props = { ...picking(), onapprove };
    render(IndexList, { props });
    await fireEvent.click(
      foot().getByRole("button", { name: "Approve 3 claims" }),
    );
    await lose(props);
    await say(false);
    expect(foot().queryByText(SAID)).toBeNull();
    expect(critical).toHaveBeenCalledOnce();
  });

  it("is said in a toast when the person has left the list", async () => {
    const { onapprove, say } = answers();
    const { unmount } = render(IndexList, {
      props: { ...picking(), onapprove },
    });
    await fireEvent.click(
      foot().getByRole("button", { name: "Approve 3 claims" }),
    );
    unmount();
    await say(false);
    expect(critical).toHaveBeenCalledOnce();
    expect(critical.mock.calls[0]![0]).toBe(TOAST);
  });

  it("is dropped without a word when the person changes the picks", async () => {
    const { onapprove, say } = answers();
    render(IndexList, { props: { ...picking(), onapprove } });
    await fireEvent.click(
      foot().getByRole("button", { name: "Approve 3 claims" }),
    );
    await say(false);
    await fireEvent.click(
      screen.getAllByRole("checkbox", { name: /^Select / })[0]!,
    );
    expect(
      foot().getByRole("button", { name: "Approve 2 claims" }),
    ).toBeTruthy();
    expect(foot().queryByText(SAID)).toBeNull();
    expect(critical).not.toHaveBeenCalled();
  });
});

describe("index-list: while the first claims load", () => {
  it("holds the place of the filter whose options come with them", () => {
    const filter = () => screen.queryAllByRole("button", { name: /^Person/ });
    const { unmount } = render(IndexList, {
      props: states({ go: () => {} }).default!,
    });
    const there = filter().length;
    unmount();
    render(IndexList, { props: states({ go: () => {} }).loading! });
    expect(there).toBeGreaterThan(0);
    expect(filter()).toHaveLength(there);
  });
});

describe("index-list: Escape on a phone", () => {
  const picks = () =>
    screen.queryAllByRole("checkbox", { name: /^Select / }).length;

  it("ends the selection from a row's box", async () => {
    render(IndexList, { props: picking() });
    const [box] = screen.getAllByRole("checkbox", { name: /^Select / });
    await fireEvent.keyDown(box!, { key: "Escape" });
    expect(picks()).toBe(0);
  });

  it("belongs to what is open above the page", async () => {
    render(IndexList, { props: picking() });
    const alert = document.createElement("div");
    alert.setAttribute("role", "alertdialog");
    document.body.append(alert);
    await fireEvent.keyDown(alert, { key: "Escape" });
    alert.remove();
    expect(picks()).toBeGreaterThan(0);
  });
});
