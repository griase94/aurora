// $app/navigation stand-in. `goto` moves the mocked page.url (so a FilterChips
// row really selects), `pushState` writes page.state (so shallow-routed sheets
// really open). Nothing ever leaves the sandbox. One implementation: the
// sandbox router that Aurora components use (app-state.svelte.ts).
import { sandboxRouter } from "./app-state.svelte";

export async function goto(url: string | URL, _opts?: unknown): Promise<void> {
  await sandboxRouter.goto(String(url));
}
export function pushState(
  url: string | URL,
  state: Record<string, unknown>,
): void {
  sandboxRouter.pushState(String(url), state);
}
export function replaceState(
  url: string | URL,
  state: Record<string, unknown>,
): void {
  sandboxRouter.replaceState(String(url), state);
}
export async function invalidate(_dep?: unknown): Promise<void> {}
export async function invalidateAll(): Promise<void> {}
export async function preloadData(
  _href: string,
): Promise<{ type: "loaded"; status: number; data: Record<string, unknown> }> {
  return { type: "loaded", status: 200, data: {} };
}
export async function preloadCode(..._urls: string[]): Promise<void> {}
export function beforeNavigate(_cb: unknown): void {}
export function afterNavigate(_cb: unknown): void {}
export function onNavigate(_cb: unknown): void {}
export function disableScrollHandling(): void {}
