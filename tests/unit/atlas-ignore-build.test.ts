// @vitest-environment node
/**
 * The aurora-atlas Vercel project builds every commit on `main` and nothing
 * else (scripts/atlas-ignore-build.sh): exit 1 builds, exit 0 skips.
 */
import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

const run = (ref: string | undefined) => {
  const env: NodeJS.ProcessEnv = { ...process.env };
  if (ref === undefined) delete env["VERCEL_GIT_COMMIT_REF"];
  else env["VERCEL_GIT_COMMIT_REF"] = ref;
  return spawnSync("bash", ["scripts/atlas-ignore-build.sh"], {
    encoding: "utf8",
    env,
  });
};

describe("atlas-ignore-build.sh", () => {
  it("builds main", () => {
    expect(run("main").status).toBe(1);
  });

  it.each(["feat/x", "production", "main-old", "", undefined])(
    "skips %s",
    (ref) => {
      expect(run(ref).status).toBe(0);
    },
  );
});
