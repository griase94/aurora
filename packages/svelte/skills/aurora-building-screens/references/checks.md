# What `check-screen` reports, and how to teach it

`pnpm exec aurora-skills check-screen <paths…>` (the skill's `scripts/check-screen.mjs`) reads
`.svelte`, `.ts`, `.js` and `.css` files (it skips `node_modules`, build output and tests) and
prints one line per finding: `path:line: <level> <id>: <what it found>. Do: <what to do>`.

- `error` is always wrong. One of them makes the run exit 1.
- `review` never fails the run, but each one needs an answer in the code: a change, or a waiver.
- Exit 2: a wrong call, a missing path, or a rule that does not work (the last lines name it; the
  other rules have reported).

`check-screen --json <paths…>` gives a script the same: one object with `findings` (`path`, `line`, `level`,
`id`, `message`), `scanned`, `leftOut` (rules that do not work) and `oldTokens`. The exit codes stay.

`check-screen --rules` prints every rule with what it finds, what to do about it and where it is
explained. That list is complete; no page repeats it.

A finding that is right as written gets a comment on the line before:
`<!-- aurora-check-ignore <id>: <reason> -->` in markup, `// aurora-check-ignore <id>: <reason>`
in script, the same between `/*` and `*/` in CSS. The check then skips that line; the reason is for
the reviewer.

## A rule of the app's own

When a review finds the same mistake a second time and a script can see it, write the script instead
of a third comment. One file per rule in `.aurora/screen-rules/` at the app's root, committed with
the app; `check-screen` runs it beside Aurora's rules from then on. It takes the nearest such folder
above each file it reads, no further up than the repository, and it runs what is in there: review a
rule file as you review code. The file's name is the id:

```js
// .aurora/screen-rules/plain-table.mjs
export default {
  id: "plain-table",
  level: "review", // or "error", when it is wrong every time
  files: "svelte", // svelte, css, script or any
  finds: "a plain `<table>` on a page",
  todo: "use the app's `BookingList`, which folds into cards on a phone",
  from: "the review of the bookings page",
  examples: {
    bad: ['<table class="w-full"></table>'],
    good: ["<BookingList {rows} />"],
  },
  check: (file) => file.tags("table").map(({ index }) => ({ index })),
};
```

`check` returns the position of every break, `{ index }`, with a `message` when one break needs its
own words. It reads:

| `file.…`         | What it is                                                                                                                                                    |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tags("A", "B")` | the tags of these names, or every tag: `index`, `name`, `tag` (its whole text), `classes` (without variants such as `hover:`), `body` (up to its closing tag) |
| `styles`         | the rule blocks of a stylesheet or of `<style>`: `index`, `body` (its own declarations; a nested rule is a block of its own)                                  |
| `code`           | the text without any comment, for a search of your own; `markup` still has those at the end of a line                                                         |
| `text`, `path`   | the file as it is; `kind` says which of the three it is                                                                                                       |

Positions are the same in all of them. Lines, waivers and the order of findings are the runner's work;
a rule that needs them itself gets `waived(index)` and `lineOf(index)` in the second argument of
`check`. `files: "css"` reads stylesheets only: for a `<style>` in a component take `"any"` and
`file.styles`.
Aurora's own rules are in `scripts/rules/` of this skill and import nothing: copy the nearest one as
a start.

**Done when** `check-screen --prove` exits 0: it runs every rule over its examples (each bad one
found, no good one, none inside a comment). Then run it over `src` and read what it finds: a rule that
is wrong more often than right costs more than the mistake.

A mistake any app could make belongs into Aurora: report it with the `aurora-reporting-gaps` skill and
put the rule file into the draft.
