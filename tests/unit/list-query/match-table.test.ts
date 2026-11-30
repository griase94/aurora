// @vitest-environment node
/**
 * The shared match table, TS side: every case through `parse` and the client
 * matcher. The DB lane runs the same cases through `buildWhere`
 * (tests/integration/list-query-sql.test.ts).
 */
import { describe, expect, it } from "vitest";
import { parse, buildIndex, runClientQuery } from "@aurora/svelte/query";
import {
  AUSLAGEN_DEF,
  CORPUS_AUSLAGEN,
  CORPUS_MEMBERS,
  MATCH_CASES,
  MEMBER_DEF,
  auslageRow,
  memberRow,
} from "./match-table.js";

const memberIndex = buildIndex(MEMBER_DEF, CORPUS_MEMBERS.map(memberRow));
const auslagenIndex = buildIndex(AUSLAGEN_DEF, CORPUS_AUSLAGEN.map(auslageRow));

describe("shared match table (TS matcher)", () => {
  it.each(
    MATCH_CASES.map((c) => [`${c.list}: ${c.url} (${c.why})`, c] as const),
  )("%s", (_name, c) => {
    const def = c.list === "members" ? MEMBER_DEF : AUSLAGEN_DEF;
    const index = c.list === "members" ? memberIndex : auslagenIndex;
    const state = parse(def, c.url);
    // Every row: the match table is about which rows, not about paging.
    const result = runClientQuery(
      index as typeof auslagenIndex,
      { ...state, page: 1000 },
      { ctx: c.ctx },
    );
    expect(result.rows.map((r) => r.id).sort()).toEqual([...c.expect].sort());
    expect(result.total).toBe(c.expect.length);
  });

  it("covers every facet of both defs at least once", () => {
    for (const def of [MEMBER_DEF, AUSLAGEN_DEF]) {
      const list = def === MEMBER_DEF ? "members" : "auslagen";
      for (const f of def.facets) {
        const used = MATCH_CASES.some(
          (c) =>
            c.list === list &&
            new RegExp(`(^|&)${f.key}(Min|Max|Von|Bis)?=`).test(c.url),
        );
        expect(used, `${def.key}: facet ${f.key} has no case`).toBe(true);
      }
    }
  });
});
