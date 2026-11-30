<script lang="ts">
  import { onDestroy } from "svelte";
  import {
    FilterSheet,
    buildIndex,
    createListQuery,
    parse,
    runClientQuery,
    type ListQueryDef,
    type ListQueryState,
  } from "@aurora/svelte/list-query";

  const rows = [
    { name: "Anna Huber", status: "aktiv" },
    { name: "Julia Berger", status: "aktiv" },
    { name: "Karl Maier", status: "ausgetreten" },
  ];

  const def: ListQueryDef = {
    key: "mitglieder",
    mode: "client",
    search: { fields: [{ key: "name", label: "Name", kind: "text" }] },
    facets: [
      {
        kind: "enum",
        key: "status",
        label: "Status",
        quick: true,
        options: [
          { value: "aktiv", label: "Aktiv" },
          { value: "ausgetreten", label: "Ausgetreten" },
        ],
      },
    ],
    noun: { one: "Mitglied", many: "Mitglieder" },
  };

  // A client list: the whole roster is loaded, every question is answered in memory.
  const index = buildIndex(def, rows);
  const answer = (state: ListQueryState) => runClientQuery(index, state);
  let url = new URL("https://example.test/mitglieder");
  const query = createListQuery(def, url, answer(parse(def, url)), {
    compute: answer,
    navigate(next) {
      url = new URL(next, url);
      query.update(url, answer(parse(def, url)));
    },
  });
  onDestroy(() => query.destroy());

  let open = $state(true);
  let snap = $state.raw(query.get());
  $effect(() => query.subscribe((value) => (snap = value)));
</script>

<FilterSheet
  def={snap.def}
  committed={snap.state}
  isOpen={() => open}
  onclose={() => (open = false)}
  onApply={(filters) => query.setFilters(filters)}
  count={() => snap.result.total}
/>
