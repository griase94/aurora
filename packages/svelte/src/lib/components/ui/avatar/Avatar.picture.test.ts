/**
 * The picture's states in a DOM, and the hydration of the server's HTML: the
 * initials are there before, during and instead of the picture.
 */
import { flushSync, hydrate, unmount } from "svelte";
import { join } from "node:path";
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildServer, type ServerBuild } from "../../../test-support/server-render.test.helpers";
import Avatar from "./Avatar.svelte";

const part = (container: Element, name: string) =>
  container.querySelector(`[data-slot="${name}"]`);
const state = (container: Element) =>
  part(container, "avatar")?.getAttribute("data-state");

/** What the browser knows of a picture: the test DOM calls every one complete, with no width. */
function picture(complete: boolean, decode?: () => Promise<void>) {
  vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(complete);
  if (decode) vi.spyOn(HTMLImageElement.prototype, "decode").mockImplementation(decode);
}

beforeEach(() => picture(false));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("the picture", () => {
  it("is loading, then loaded, over initials that stay in place", async () => {
    const { container } = render(Avatar, { name: "Anna Huber", src: "/anna.jpg" });
    expect(state(container)).toBe("loading");
    await fireEvent.load(part(container, "avatar-image")!);
    expect(state(container)).toBe("loaded");
    expect(part(container, "avatar-initials")?.textContent).toBe("AH");
  });

  it("goes when it fails, and the initials remain", async () => {
    const { container } = render(Avatar, { name: "Anna Huber", src: "/gone.jpg" });
    await fireEvent.error(part(container, "avatar-image")!);
    expect(state(container)).toBe("failed");
    expect(part(container, "avatar-image")).toBeNull();
    expect(part(container, "avatar-initials")?.textContent).toBe("AH");
  });

  it("starts over with a new address, on a new element", async () => {
    const { container, rerender } = render(Avatar, { name: "Anna Huber", src: "/gone.jpg" });
    await fireEvent.error(part(container, "avatar-image")!);
    await rerender({ src: "/anna.jpg" });
    expect(state(container)).toBe("loading");
    const first = part(container, "avatar-image");
    await fireEvent.load(first!);
    await rerender({ name: "Noor Tanaka", src: "/noor.jpg" });
    expect(state(container)).toBe("loading");
    // The old element would keep the old face until the new one is there.
    expect(part(container, "avatar-image")).not.toBe(first);
  });

  it("ignores the late answer of a picture that has been replaced", async () => {
    const { container, rerender } = render(Avatar, { name: "Anna Huber", src: "/slow.jpg" });
    const slow = part(container, "avatar-image")!;
    await rerender({ src: "/anna.jpg" });
    await fireEvent.load(part(container, "avatar-image")!);
    await fireEvent.load(slow);
    expect(state(container)).toBe("loaded");
    await fireEvent.error(slow);
    expect(state(container)).toBe("loaded");
  });

  // Its events came before the script, and a strict policy blocks their replay.
  it.each([
    ["failed", () => Promise.reject(new Error("broken"))],
    ["loaded", () => Promise.resolve()],
  ] as const)("a picture that had %s before the script is known by decoding it", async (as, decode) => {
    picture(true, decode);
    const { container } = render(Avatar, { name: "Anna Huber", src: "/anna.svg" });
    await vi.waitFor(() => expect(state(container)).toBe(as));
    expect(part(container, "avatar-initials")?.textContent).toBe("AH");
  });
});

describe("hydration", () => {
  let server: ServerBuild;
  beforeAll(async () => {
    server = await buildServer(join(import.meta.dirname, "Avatar.svelte"));
  }, 60_000);
  afterAll(() => server?.dispose());

  it.each([
    { name: "Anna Huber" },
    { name: "Anna Huber", src: "/anna.jpg", alt: "Anna Huber" },
    { name: "" },
    { name: "منى عادل", hue: "neutral" as const },
  ])("the first client render of %j is the server's", (props) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const target = document.createElement("div");
    document.body.append(target);
    target.innerHTML = server.render(props);
    const seen = () => {
      const el = part(target, "avatar")!;
      return [
        el.textContent?.trim(),
        el.getAttribute("style"),
        el.getAttribute("data-state"),
        el.getAttribute("role"),
        el.querySelectorAll("img, svg").length,
      ];
    };
    const before = seen();
    const element = part(target, "avatar");
    const app = hydrate(Avatar, { target, props });
    flushSync();
    expect(seen()).toEqual(before);
    expect(part(target, "avatar")).toBe(element);
    expect(warn).not.toHaveBeenCalled();
    unmount(app);
    target.remove();
    warn.mockRestore();
  });
});
