/** Alone in its file: once the code is loaded, it stays for the whole file. */
import { cleanup, render } from "@testing-library/svelte";
import { afterEach, expect, it, vi } from "vitest";
import ConnectionStatus from "./ConnectionStatus.svelte";
import { popoverSurface } from "../popover/load-surface.svelte.js";

afterEach(() => cleanup());

it("asks for the code of its details while there is still a connection", async () => {
  expect(popoverSurface.current).toBeNull();
  render(ConnectionStatus, { props: { online: true } });
  expect(document.querySelector("button")).toBeNull();
  await vi.waitFor(() => expect(popoverSurface.current).not.toBeNull());
});
