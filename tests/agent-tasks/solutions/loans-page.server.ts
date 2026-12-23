import { buildIndex, parse, runClientQuery } from "@aurora/svelte/query";
import { LOANS_LIST } from "$lib/loans-list";
import { allLoans } from "$lib/server/loans";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ url }) => ({
  result: runClientQuery(
    buildIndex(LOANS_LIST, allLoans()),
    parse(LOANS_LIST, url),
  ),
});
