# Decision tables

One file per **cluster**: a set of components that answer the same job, where the question is
not "what is this component for" but "which of these". A component's own page says when to use
it (chapter "When to use"); the table here says how to choose between the siblings, with the
numbers in one place so the pages cannot contradict each other.

The tables are generated into `catalog.json` in the package and read by
`pnpm exec aurora-skills choose <words>` in an app. Beside them the catalogue lists the
components an app can import. A pattern page (a confirm, a form, a list page) is not in it: it is
a page to read, not a part to import.

`choose` prints a table when the query names one of its `words` (every word of an entry such as
"ask before"), its `title`, or a component one of its rows uses. The `job`, the questions and the
answers find nothing, so a word people say belongs in `words`.

A word can be part of a name for something else: a "tab bar" on a phone moves between places and
picks nothing. Such a phrase goes into the table's `except`: inside it the word does not call the
table, anywhere else in the request it does.

## Reading a table

Answer the questions, then take the **first row that fits**, top to bottom. A row fits when
every answer under `when` matches; a question a row does not name does not matter to it. An
agent that cannot answer a question from the task asks the person, in the question's words.

## The format

```json
{
  "id": "one-of-several",
  "title": "Picking one of several",
  "job": "One sentence: what the person is doing when this table applies.",
  "words": ["what", "people", "call", "it"],
  "except": ["a phrase", "in which a word means something else"],
  "questions": [
    {
      "id": "does",
      "ask": "What does the choice do?",
      "answers": { "view": "shows other content" }
    },
    {
      "id": "count",
      "ask": "How many options can there be, at most?",
      "kind": "count"
    }
  ],
  "rows": [
    {
      "when": { "does": "view", "count": { "max": 5 } },
      "use": "Tabs",
      "props": { "variant": "segmented" },
      "note": "What else to set, in a sentence.",
      "why": "The reason, in a sentence a stranger to the library understands."
    }
  ]
}
```

- `when`: per question id, an answer key, a list of answer keys (any of them), or for a
  `count` question `{ "min": n, "max": n }`: whole numbers, either may be left out, not both.
- `use`: the component's exported name. `props` only for a prop the row depends on.
- `note` and `why` are one sentence each, at most 200 characters. No app's vocabulary: a table
  is read by agents in every app.

## What the guard holds

`tests/unit/kit-choose.test.ts` reads every table and fails when:

- a row names a component, a prop or a value that does not exist, or one that is deprecated;
- a `note` names a deprecated prop or value of the row's component in code (`name` or
  `name="value"`; code that is no prop of the component is not checked);
- a row has no `why`, or its `note` or `why` is too long;
- a row names a question or an answer the table does not define, or a question is never used;
- a range on a `count` question has a key other than `min` and `max`, has neither, is not in whole
  numbers, or has `min` above `max`;
- two questions of a table, or two tables, have the same `id`;
- a row can never be reached because the rows above it take every case it covers;
- some combination of answers reaches no row (the last row of a branch is its catch-all);
- two tables claim the same word;
- a phrase under `except` does not hold one of the table's `words` and at least one word more.

## Changing a table

A threshold (the five of a segmented track, the dozen of a select) lives here and nowhere
else: change the row, and change the sentence on the component's page in the same pull
request. A new component that joins a cluster gets its row before it ships; if no row can be
written, the component has no job of its own yet.
