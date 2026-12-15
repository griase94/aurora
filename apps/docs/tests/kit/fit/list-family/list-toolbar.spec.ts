/** The list-toolbar folder's share of the list family's fit sweep (register.ts). */
import { test } from "@playwright/test";
import { folderCases } from "./register";
import { listToolbar } from "./list-toolbar";

for (const { c, run } of folderCases(listToolbar))
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, run);
  });
