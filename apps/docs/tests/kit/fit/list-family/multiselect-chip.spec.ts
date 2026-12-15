/** The multiselect-chip folder's share of the list family's fit sweep (register.ts). */
import { test } from "@playwright/test";
import { folderCases } from "./register";
import { multiselectChip } from "./multiselect-chip";

for (const { c, run } of folderCases(multiselectChip))
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, run);
  });
