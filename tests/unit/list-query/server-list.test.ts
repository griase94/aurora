// @vitest-environment node
/**
 * createServerList: a server list asks its endpoint for each question, keeps
 * the last good rows when an answer fails, says so offline, and lets only the
 * newest question answer.
 */
import { describe, expect, it, vi } from "vitest";
import { createServerList, emptyResult } from "@aurora/svelte/list-query";
import type {
  ListQueryController,
  ResultStatus,
} from "@aurora/svelte/list-query";
import type { ListQueryResult } from "@aurora/svelte/query";

const answer = (ids: string[]): ListQueryResult<string> => ({
  ...emptyResult<string>(),
  rows: ids,
  total: ids.length,
  totalAll: ids.length,
});

function setup(
  fetchResult: (
    url: URL,
    signal: AbortSignal,
  ) => Promise<ListQueryResult<string>>,
  offline = false,
) {
  const pushes: string[] = [];
  const replaces: string[] = [];
  const statuses: ResultStatus[] = [];
  const updates: [string, string[], boolean][] = [];
  const list = createServerList<string>({
    origin: "http://x",
    pushState: (u) => pushes.push(u),
    replaceState: (u) => replaces.push(u),
    fetchResult,
    isOffline: () => offline,
    onStatus: (s) => statuses.push(s),
  });
  const controller = {
    update: (
      url: URL,
      r: ListQueryResult<string>,
      o?: { keepDraft?: boolean },
    ) => updates.push([url.search, r.rows, !!o?.keepDraft]),
  } as unknown as ListQueryController<string>;
  list.attach(
    controller,
    answer(["a", "b"]),
    new URL("http://x/app/inbox?q=ab"),
  );
  return { list, pushes, replaces, statuses, updates };
}

describe("createServerList", () => {
  it("writes a commit as a history entry and hands the answer to the controller", async () => {
    const t = setup(async () => answer(["c"]));
    await t.list.navigate("/app/inbox?q=c", {
      replace: false,
      reason: "commit",
    });
    expect(t.pushes).toEqual(["/app/inbox?q=c"]);
    expect(t.updates).toEqual([["?q=c", ["c"], false]]);
    expect(t.statuses).toEqual(["ok"]);
  });

  it("rewrites the entry while typing", async () => {
    const t = setup(async () => answer([]));
    await t.list.navigate("/app/inbox?q=c", {
      replace: true,
      reason: "search",
    });
    expect(t.replaces).toEqual(["/app/inbox?q=c"]);
    expect(t.pushes).toEqual([]);
  });

  it("keeps the last good rows when an answer fails", async () => {
    const t = setup(async () => {
      throw new Error("500");
    });
    await t.list.navigate("/app/inbox?q=z", {
      replace: false,
      reason: "commit",
    });
    expect(t.statuses).toEqual(["error"]);
    // The controls go back to the question those rows answer, and the
    // search field keeps what was typed.
    expect(t.updates).toEqual([["?q=ab", ["a", "b"], true]]);
  });

  it("a failed retry after a good one goes back to the newest good question", async () => {
    let fail = false;
    const t = setup(async (url) => {
      if (fail) throw new Error("500");
      return answer([url.searchParams.get("q")!]);
    });
    await t.list.navigate("/app/inbox?q=c", {
      replace: false,
      reason: "commit",
    });
    fail = true;
    await t.list.navigate("/app/inbox?q=d", {
      replace: false,
      reason: "commit",
    });
    expect(t.updates.at(-1)).toEqual(["?q=c", ["c"], true]);
  });

  it("says offline when the device is", async () => {
    const t = setup(async () => {
      throw new TypeError("Failed to fetch");
    }, true);
    await t.list.load(new URL("http://x/app/inbox?q=z"));
    expect(t.statuses).toEqual(["offline"]);
  });

  it("lets only the newest question answer", async () => {
    const resolvers: (() => void)[] = [];
    const seen: AbortSignal[] = [];
    const t = setup(
      (url, signal) =>
        new Promise((resolve) => {
          seen.push(signal);
          resolvers.push(() => resolve(answer([url.searchParams.get("q")!])));
        }),
    );
    const slow = t.list.navigate("/app/inbox?q=old", {
      replace: true,
      reason: "search",
    });
    const fast = t.list.navigate("/app/inbox?q=new", {
      replace: true,
      reason: "search",
    });
    expect(seen[0]!.aborted).toBe(true);
    resolvers[1]!();
    await fast;
    resolvers[0]!();
    await slow;
    expect(t.updates).toEqual([["?q=new", ["new"], false]]);
  });

  it("a fresh load answer replaces a request still on its way", async () => {
    const signal = vi.fn();
    const t = setup(
      (_url, s) =>
        new Promise(() => {
          s.addEventListener("abort", signal);
        }),
    );
    void t.list.navigate("/app/inbox?q=x", {
      replace: false,
      reason: "commit",
    });
    t.list.accept(new URL("http://x/app/inbox"), answer(["fresh"]));
    expect(signal).toHaveBeenCalled();
    expect(t.updates).toEqual([["", ["fresh"], false]]);
  });
});
