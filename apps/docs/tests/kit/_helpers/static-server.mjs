/**
 * static-server.mjs — serve a built Storybook directory over HTTP for the two
 * kit specs. Started by apps/docs/playwright.kit.config.ts as its `webServer`.
 *
 * Why a server at all, when Playwright can open `file://`: the manager fetches
 * `index.json` and the preview fetches its own chunks, and a `file://` origin
 * fails both under Chromium's CORS rules. Why not a package: every static
 * server on npm would be a new dependency for forty lines of `node:http`, and
 * the kit pins every addition exactly.
 *
 * Usage: node static-server.mjs <dir> <port>
 */
import { createServer } from "node:http";
import { createReadStream, statSync } from "node:fs";
import { extname, join, normalize, resolve, sep } from "node:path";

const root = resolve(process.argv[2] ?? "storybook-static");
const port = Number(process.argv[3] ?? 6007);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".pdf": "application/pdf",
  ".txt": "text/plain; charset=utf-8",
};

function resolveInsideRoot(urlPath) {
  // decodeURIComponent so a story id with an umlaut in its filename resolves;
  // the normalize + prefix check is what keeps `..` from escaping the root.
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  const candidate = normalize(join(root, decoded));
  if (candidate !== root && !candidate.startsWith(root + sep)) return null;
  return candidate;
}

createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://127.0.0.1");
  let filePath = resolveInsideRoot(url.pathname);
  if (filePath === null) {
    res.writeHead(403, { "content-type": "text/plain; charset=utf-8" });
    res.end("path escapes the served root");
    return;
  }
  try {
    if (statSync(filePath).isDirectory())
      filePath = join(filePath, "index.html");
  } catch {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end(`not found: ${url.pathname}`);
    return;
  }
  let size;
  try {
    size = statSync(filePath).size;
  } catch {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end(`not found: ${url.pathname}`);
    return;
  }
  res.writeHead(200, {
    "content-type":
      TYPES[extname(filePath).toLowerCase()] ?? "application/octet-stream",
    "content-length": size,
    "cache-control": "no-store",
  });
  createReadStream(filePath).pipe(res);
}).listen(port, "127.0.0.1", () => {
  process.stdout.write(`[kit-static] ${root} on http://127.0.0.1:${port}\n`);
});
