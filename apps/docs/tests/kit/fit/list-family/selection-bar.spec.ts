/** The selection-bar folder's share of the list family's fit sweep (register.ts). */
import { test } from "@playwright/test";
import { folderCases } from "./register";
import { selectionBar } from "./selection-bar";

for (const { c, run } of folderCases(selectionBar))
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, run);
  });
