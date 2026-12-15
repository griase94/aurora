/** The sticky-action-bar folder's share of the list family's fit sweep (register.ts). */
import { test } from "@playwright/test";
import { folderCases } from "./register";
import { stickyActionBar } from "./sticky-action-bar";

for (const { c, run } of folderCases(stickyActionBar))
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, run);
  });
