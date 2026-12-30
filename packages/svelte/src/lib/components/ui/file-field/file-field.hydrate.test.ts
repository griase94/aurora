/**
 * FileField before its page wakes up: the server's HTML works without script,
 * and a file chosen in it is not lost.
 */
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { flushSync, hydrate, tick, unmount } from "svelte";
import { join } from "node:path";
import { buildServer, type ServerBuild } from "../../../test-support/server-render.test.helpers";
import Harness from "./FileField.test.svelte";

let server: ServerBuild;
beforeAll(async () => {
  server = await buildServer(join(import.meta.dirname, "FileField.test.svelte"));
}, 60_000);
afterAll(() => server?.dispose());

function served(props: Record<string, unknown>) {
  const target = document.body.appendChild(document.createElement("div"));
  target.innerHTML = server.render(props);
  return { target, input: target.querySelector<HTMLInputElement>('input[type="file"]')! };
}

it("the server's input is reachable beside a stored file, until the buttons work", () => {
  const props = { stored: { name: "ferry-ticket.pdf" } };
  const { target, input } = served(props);
  expect(target.textContent).toContain("ferry-ticket.pdf");
  expect(input.hasAttribute("tabindex")).toBe(false);

  const said = [vi.spyOn(console, "warn"), vi.spyOn(console, "error")].map((spy) => spy.mockImplementation(() => {}));
  const app = hydrate(Harness, { target, props });
  flushSync();
  const lines = said.flatMap((spy) => spy.mock.calls.map((c) => String(c[0])));
  said.forEach((spy) => spy.mockRestore());
  expect(lines.filter((l) => /hydrat/i.test(l))).toEqual([]);
  expect(target.querySelector('input[type="file"]')).toBe(input);
  expect(input.getAttribute("tabindex")).toBe("-1");
  void unmount(app);
  target.remove();
});

it("a file chosen before the page woke up becomes the value", () => {
  const { target, input } = served({});
  const list = new DataTransfer();
  const file = new File(["x"], "early.pdf", { type: "application/pdf" });
  list.items.add(file);
  input.files = list.files;
  const onValueChange = vi.fn();
  const app = hydrate(Harness, { target, props: { onValueChange } });
  flushSync();
  expect(onValueChange).toHaveBeenCalledExactlyOnceWith(file);
  expect(input.files![0]).toBe(file);
  expect(target.querySelector('[data-slot="file-field"]')!.getAttribute("data-state")).toBe("filled");
  void unmount(app);
  target.remove();
});

it.each(["group", "field", "none"])("a file refused as the page wakes up says why (%s)", async (around) => {
  const props = { accept: "application/pdf", around };
  const { target, input } = served(props);
  const list = new DataTransfer();
  list.items.add(new File(["x"], "early.txt", { type: "text/plain" }));
  input.files = list.files;
  const app = hydrate(Harness, { target, props });
  flushSync();
  await tick();
  flushSync();
  expect(target.querySelector('[data-slot="file-field"]')!.getAttribute("data-state")).toBe("refused");
  expect(target.textContent).toContain("early.txt");
  void unmount(app);
  target.remove();
});

it.each(["group", "field", "none"])("a file chosen before the page woke up is told to the form once it is awake (%s)", async (around) => {
  const props = { around, error: "This file cannot be read." };
  const { target, input } = served(props);
  if (around !== "none") expect(target.textContent).toContain(props.error);
  const list = new DataTransfer();
  list.items.add(new File(["x"], "early.pdf", { type: "application/pdf" }));
  input.files = list.files;
  const heard = vi.fn();
  target.addEventListener("change", heard);
  const app = hydrate(Harness, { target, props });
  flushSync();
  await vi.waitFor(() => expect(heard).toHaveBeenCalledOnce());
  flushSync();
  expect(input.files![0]!.name).toBe("early.pdf");
  // A Field drops the server's error on any edit; a FieldGroup keeps it for the server to answer.
  if (around === "field") await vi.waitFor(() => expect(input.getAttribute("aria-invalid")).not.toBe("true"));
  void unmount(app);
  target.remove();
});

it("read-only, a file chosen before the page woke up is let go", () => {
  const props = { readonly: true };
  const { target, input } = served(props);
  const list = new DataTransfer();
  list.items.add(new File(["x"], "early.pdf", { type: "application/pdf" }));
  input.files = list.files;
  const onValueChange = vi.fn();
  const app = hydrate(Harness, { target, props: { ...props, onValueChange } });
  flushSync();
  expect(onValueChange).not.toHaveBeenCalled();
  expect(input.files).toHaveLength(0);
  void unmount(app);
  target.remove();
});

it("the camera leaves its press to the input until it works itself", () => {
  const props = { capture: true };
  const { target } = served(props);
  const cameras = () => [...target.querySelectorAll('[data-slot^="file-field-photo"]')].map((el) => el.closest("button") ?? el.querySelector("button"));
  expect(cameras().map((el) => el!.hasAttribute("inert"))).toEqual([true, true]);
  const app = hydrate(Harness, { target, props });
  flushSync();
  expect(cameras().map((el) => el!.hasAttribute("inert"))).toEqual([false, false]);
  void unmount(app);
  target.remove();
});
