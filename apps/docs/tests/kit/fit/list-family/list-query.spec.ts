/** The list-query folder's share of the list family's fit sweep (register.ts). */
import { test } from "@playwright/test";
import { folderCases } from "./register";
import { listQuery } from "./list-query";

for (const { c, run } of folderCases(listQuery))
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, run);
  });
