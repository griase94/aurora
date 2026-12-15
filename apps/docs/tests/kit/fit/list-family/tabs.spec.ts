/** The tabs folder's share of the list family's fit sweep (register.ts). */
import { test } from "@playwright/test";
import { folderCases } from "./register";
import { tabs } from "./tabs";

for (const { c, run } of folderCases(tabs))
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, run);
  });
