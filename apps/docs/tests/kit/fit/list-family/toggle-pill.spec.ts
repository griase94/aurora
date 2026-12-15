/** The toggle-pill folder's share of the list family's fit sweep (register.ts). */
import { test } from "@playwright/test";
import { folderCases } from "./register";
import { togglePill } from "./toggle-pill";

for (const { c, run } of folderCases(togglePill))
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, run);
  });
