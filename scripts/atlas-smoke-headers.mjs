#!/usr/bin/env node
// Does the deployed Aurora site (Atlas at /, Handbook at /handbook/) send the
// cache and security headers apps/docs/vercel.json asks for? The static checks
// (apps/docs/scripts/check-site.ts) read the file; this asks the host, which is
// the only proof that Vercel applied it (HP-1): a `source` pattern that
// matches nothing is valid JSON and a warm visit that revalidates 60 files.
//
//   - a content-hashed file under /assets/ and one under /handbook/assets/ are
//     `immutable`;
//   - the manager runtime (/handbook/sb-manager/runtime.js) and both HTML pages
//     are NOT immutable, so a deploy never pairs an old manager with a new preview;
//   - `X-Content-Type-Options: nosniff` and `frame-ancestors 'self'` on the page.
//
// Usage: node scripts/atlas-smoke-headers.mjs https://<the Atlas alias>
// Exit 1 with one line per problem. Read-only: GET and HEAD, no credentials.
const base = (process.argv[2] ?? process.env.ATLAS_URL ?? "").replace(
  /\/$/,
  "",
);
if (!/^https?:\/\//.test(base)) {
  console.error("usage: node scripts/atlas-smoke-headers.mjs https://<host>");
  process.exit(2);
}

const problems = [];
const bad = (m) => problems.push(m);

async function get(path, method = "GET") {
  const res = await fetch(base + path, { method, redirect: "follow" });
  return res;
}

/** The path of the first assets/ file an HTML page references, resolved against the page. */
function firstAsset(html, pagePath) {
  const m = /(?:src|href)="([^"]*assets\/[^"?]+\.(?:js|css))"/.exec(html);
  return m ? new URL(m[1], base + pagePath).pathname : null;
}

async function expectImmutable(path) {
  const res = await get(path, "HEAD");
  const cc = res.headers.get("cache-control") ?? "";
  if (res.status !== 200) bad(`${path}: status ${res.status}`);
  else if (!/immutable/.test(cc))
    bad(`${path}: Cache-Control is "${cc}", expected immutable (HP-1)`);
  else console.log(`✓ ${path}: ${cc}`);
}

async function expectRevalidated(path) {
  const res = await get(path, "HEAD");
  const cc = res.headers.get("cache-control") ?? "";
  if (res.status !== 200) bad(`${path}: status ${res.status}`);
  else if (/immutable/.test(cc))
    bad(
      `${path}: Cache-Control is "${cc}", but this file is not content-hashed`,
    );
  else console.log(`✓ ${path}: ${cc || "(no Cache-Control: revalidated)"}`);
}

const atlas = await get("/");
const atlasAsset = firstAsset(await atlas.text(), "/");
if (!atlasAsset || !atlasAsset.startsWith("/assets/"))
  bad("/ references no /assets/ file");
else await expectImmutable(atlasAsset);

const frame = await get("/handbook/iframe.html");
const frameAsset = firstAsset(await frame.text(), "/handbook/iframe.html");
if (!frameAsset || !frameAsset.startsWith("/handbook/assets/"))
  bad("/handbook/iframe.html references no /handbook/assets/ file");
else await expectImmutable(frameAsset);

await expectRevalidated("/handbook/sb-manager/runtime.js");
await expectRevalidated("/");
await expectRevalidated("/handbook/");

if (atlas.headers.get("x-content-type-options") !== "nosniff")
  bad("/: X-Content-Type-Options is not nosniff");
if (
  !/frame-ancestors 'self'/.test(
    atlas.headers.get("content-security-policy") ?? "",
  )
)
  bad("/: Content-Security-Policy does not restrict frame-ancestors to 'self'");

for (const p of problems) console.error(`✗ ${p}`);
process.exit(problems.length ? 1 : 0);
