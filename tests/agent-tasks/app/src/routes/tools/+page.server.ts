import { allLoans } from "$lib/server/loans";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = () => ({
  overdue: allLoans().filter((l) => l.status === "overdue").length,
});
