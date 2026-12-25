/** A letter moves to the next row that starts with it, and the trigger names the menu it opened. */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/svelte";
import { afterEach, describe, expect, it } from "vitest";
import Host from "./dropdown-menu-keys.test.svelte";

afterEach(cleanup);

const menu = () => document.querySelector<HTMLElement>('[role="menu"]');
const row = (text: string) => screen.getByText(text).closest<HTMLElement>("[role=menuitem]")!;

async function open(props: { id?: string; own?: boolean } = {}) {
  const view = render(Host, { props });
  const trigger = screen.getByText("Actions").closest("button")!;
  trigger.focus();
  await fireEvent.keyDown(trigger, { key: "Enter" });
  await waitFor(() => expect(document.activeElement).toBe(row("Edit")));
  return { trigger, view };
}

describe.each([{ own: false }, { own: true }])("a menu (surface of the caller: $own)", ({ own }) => {
  it("goes to the row a letter names, and on to the next one with it", async () => {
    await open({ own });
    await fireEvent.keyDown(document.activeElement!, { key: "d" });
    await waitFor(() => expect(document.activeElement).toBe(row("Duplicate")));
    await fireEvent.keyDown(document.activeElement!, { key: "d" });
    await waitFor(() => expect(document.activeElement).toBe(row("Delete")));
  });

  it("is the element its trigger controls, by its own id or the caller's", async () => {
    const { trigger } = await open({ own });
    expect(menu()!.id).not.toBe("");
    expect(trigger.getAttribute("aria-controls")).toBe(menu()!.id);
    cleanup();
    const { trigger: other } = await open({ own, id: "row-menu" });
    expect(menu()!.id).toBe("row-menu");
    expect(other.getAttribute("aria-controls")).toBe("row-menu");
  });

  it("follows an id that changes while it is open", async () => {
    const { trigger, view } = await open({ own, id: "first" });
    await view.rerender({ own, id: "second" });
    expect(menu()!.id).toBe("second");
    await waitFor(() => expect(trigger.getAttribute("aria-controls")).toBe("second"));
    // It takes no focus a second time.
    expect(document.activeElement).toBe(row("Edit"));
    await fireEvent.keyDown(document.activeElement!, { key: "d" });
    await waitFor(() => expect(document.activeElement).toBe(row("Duplicate")));
  });

  it("keeps the row a key moved to right after it opened", async () => {
    await open({ own });
    const seen: (string | undefined)[] = [];
    const log = (e: FocusEvent) => seen.push((e.target as HTMLElement).textContent?.trim());
    document.addEventListener("focusin", log);
    await fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
    // Past the frame in which bits-ui marks the menu's way in.
    await new Promise((r) => setTimeout(r, 60));
    document.removeEventListener("focusin", log);
    expect(seen).toEqual(["Duplicate"]);
    await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(document.activeElement).toBe(screen.getByText("Actions").closest("button")));
  });
});
