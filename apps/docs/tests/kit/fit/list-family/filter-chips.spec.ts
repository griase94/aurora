/** The filter-chips folder's share of the list family's fit sweep (register.ts). */
import { test } from "@playwright/test";
import { folderCases } from "./register";
import { filterChips } from "./filter-chips";

for (const { c, run } of folderCases(filterChips))
  test.describe(c.group, () => {
    test.use(c.use);
    test(c.title, run);
  });
