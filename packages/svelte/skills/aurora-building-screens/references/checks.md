# What `check-screen` reports

`pnpm exec aurora-skills check-screen <paths…>` (the skill's `scripts/check-screen.mjs`) reads
`.svelte`, `.ts`, `.js` and `.css` files (it skips `node_modules`, build output and tests) and
prints one line per finding, `path:line: <level> <id>: <message>`. Exit 1 when a finding is
`error`; `review` findings never fail the run but each needs an answer in the code.

| Id                | Level  | What it found                                                                                                   | What to do                                                                                                                                        |
| ----------------- | ------ | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pin-translucent` | error  | a `sticky` or `fixed` element whose classes carry `backdrop-blur`, a `bg-…/NN` alpha colour or `bg-transparent` | paint a surface token (`bg-background`, `bg-card`): [pinned-regions.md](pinned-regions.md)                                                        |
| `pin-shadow`      | review | a `sticky` or `fixed` element with a `shadow-` or `border-b`/`border-t` hairline                                | a pinned region fades content out instead of a line; keep it only on a modal or toast                                                             |
| `dialog-drag`     | review | a `Dialog.Content` (or `DialogContent`) with a typed input inside and no `dragToDismiss` on it                  | set `dragToDismiss={false}`: [dialogs.md](dialogs.md)                                                                                             |
| `toast-critical`  | review | `toast.critical(` without a `duration`                                                                          | is this a failure the person must acknowledge? If it is feedback on their input, it belongs on the field or closes itself: [toasts.md](toasts.md) |
| `toast-error`     | error  | `toast.error(`                                                                                                  | the facade has no `error`; run the `toast-facade` codemod, then triage each call                                                                  |
| `empty-heading`   | error  | `<EmptyState` or `<NoResults` without `headingLevel`                                                            | pass the level: [lists.md](lists.md)                                                                                                              |
| `dir-pseudo`      | error  | `:dir(` in a style                                                                                              | use a `[dir="rtl"]` ancestor selector: [layout.md](layout.md)                                                                                     |
| `hand-url`        | review | `searchParams.set(`/`.get(` on a list page next to a list query                                                 | let the list query own its parameters: [lists.md](lists.md)                                                                                       |

A finding that is right as written gets a comment on the line before:
`<!-- aurora-check-ignore <id>: <reason> -->` in markup or `// aurora-check-ignore <id>: <reason>`
in script. The check then skips that line; the reason is for the reviewer.
