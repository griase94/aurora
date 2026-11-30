/** Route helpers shared by the Atlas specs. */
import type { Page, Request } from "@playwright/test";

/**
 * Count the page's requests in flight. Atlas loads its pages lazily
 * on a hash change, so a spec waits for this to reach zero instead of
 * networkidle, which costs 500 ms per route and can hang after a
 * same-document navigation.
 */
export function trackRequests(page: Page): () => number {
  // Only the requests seen starting count: one that began before the
  // tracking (the page's own load) and ends after it would otherwise take
  // the count below zero, and `go` would wait for a zero that never comes.
  const open = new Set<Request>();
  page.on("request", (r) => open.add(r));
  page.on("requestfinished", (r) => open.delete(r));
  page.on("requestfailed", (r) => open.delete(r));
  return () => open.size;
}

/**
 * Open a route by hash and wait until it has landed: `main` names the path,
 * the page has its heading and no skeleton, and no request has been in
 * flight for 120 ms. Cheaper than networkidle (500 ms of silence per route),
 * which put a width and theme past five minutes. False when the page never
 * renders (a page that throws while mounting shows nothing but the shell).
 */
export async function go(
  page: Page,
  hash: string,
  theme: string,
  inflight: () => number,
) {
  const q =
    theme === "night" ? (hash.includes("?") ? "&" : "?") + "theme=night" : "";
  const path = hash.slice(1).split("?")[0] || "/";
  await page.evaluate((h) => (location.hash = h), hash.slice(1) + q);
  const landed = await page
    .waitForFunction(
      (p) => {
        const main = document.querySelector<HTMLElement>("main#main");
        return (
          main?.dataset["route"] === p &&
          !!main.querySelector("h1") &&
          !main.querySelector("[data-page-skeleton]")
        );
      },
      path,
      { timeout: 10_000 },
    )
    .then(
      () => true,
      () => false,
    );
  if (!landed) return false;
  for (let quiet = 0; quiet < 3; ) {
    await page.waitForTimeout(40);
    quiet = inflight() === 0 ? quiet + 1 : 0;
  }
  await page.evaluate(
    () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
  return true;
}
