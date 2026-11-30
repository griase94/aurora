/**
 * One temp directory per test file, removed when the file ends.
 * Call it at the top level of a test file and make every temp directory
 * inside it: `mkdtempSync(join(TMP, "case-"))`. tests/unit/test-temp-cleanup.test.ts
 * runs the files that use it with an empty TMPDIR and fails on anything left.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll } from "vitest";

export function fileTempRoot(prefix: string): string {
  const root = mkdtempSync(join(tmpdir(), `${prefix}-`));
  afterAll(() => rmSync(root, { recursive: true, force: true }));
  return root;
}
