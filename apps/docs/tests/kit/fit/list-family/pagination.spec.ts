/** The pagination folder's share of the list family's fit sweep (register.ts). */
import { test } from "@playwright/test";
import { folderCases } from "./register";
import { pagination } from "./pagination";

for (const { c, run } of folderCases(pagination))
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, run);
  });
