# Aurora's screen templates

Whole screens, designed and built only from Aurora's parts, for the cases apps keep meeting: a
public form, a list with filters, a record's page. A template is a start, not a dependency: an
app copies one, wires its own data, and owns the copy from then on.

Each template is live in the Atlas (every state, at phone, tablet and desktop width, in every
brand, theme and density) and ships as source inside `@aurora/svelte`.

## Taking one into an app

```sh
pnpm exec aurora-templates list                 # what this version ships, with "use when"
pnpm exec aurora-templates list <words>         # the ones that match, best first; exit 1 if none
pnpm exec aurora-templates show <id>            # the manifest, readable
pnpm exec aurora-templates add <id> [--to <dir>]  # copy the files into the app
```

`add` copies and never overwrites. Without `--to` the files go to a folder of their own under the
app's lib folder (`screens/<id>`); a project without a lib folder has to name one. The first line
of each copied file names the template and the version it came from
(`aurora-template: <id>@<version>`). After copying:

1. Hand the screen its props (`data` in the manifest) from the route's `load` and form action.
2. Change the places `adapt` names, in its order: the fields or columns, the record's shape,
   the words.
3. Go through `decisions`: each one is a choice the template made for a generic case and an
   app answers for its own.
4. Replace the English sample copy with the app's own words, and delete the fixtures.
5. Run the screen check the same as for any screen (`pnpm exec aurora-skills check-screen`).

## What a template is made of

| File                   | What it is                                                                                                  |
| ---------------------- | ----------------------------------------------------------------------------------------------------------- |
| `template.json`        | the manifest: use when, keywords, not for, files, parts, data, what to adapt, decisions, states, known gaps |
| `<Name>.svelte`        | the screen: one component, props in, events out; no data fetching inside                                    |
| `fixtures.ts`          | fabricated props for every state the manifest lists                                                         |
| other `*.svelte` files | parts only this screen uses, or the frame around it (role `part` or `layout`)                               |
| other `*.ts` files     | what the screen and its route share: a list definition, the record's type (`module`)                        |

The manifest's shape is `template.schema.json`.

## Rules a template keeps

- **Only Aurora.** Imports are `@aurora/svelte/<entry>`, `@lucide/svelte/icons/<name>`, `svelte`
  and the template's own files. Never a deep path into the package.
- **No local styling of parts.** A template has no `<style>` block and gives a component no
  class that restyles it. Layout between parts is the template's (grid, gap, measure), in token
  utilities. Where a part does not fit, the part is fixed in the library; the template records
  the gap in `gaps` until then.
- **Every state is designed.** Loading, empty, filtered to nothing, failed, long content: each
  state in the manifest has fixture props, and the Atlas shows each at 390, 768 and 1280 px.
  Before you open the pull request, look at every one at 390, 744, 1024, 1440 and 3440 px, and at
  320 px for sideways scroll: no test does that for you.
- **The screen is honest about data.** Props carry everything it shows. `undefined` means still
  loading, an empty array means none. Where the blocks of one screen load and fail on their own, each
  says so in its own prop (`"loading"`, `"failed"`).
- **Sample data is made up, and plainly so.** One fabricated organisation across all templates,
  English copy, nothing from a real system.
- **It passes the check an app's screen passes:** the screen check that ships with the skills
  runs over every `.svelte` file of a template in `tests/unit/aurora-templates.test.ts`, beside the rules above
  that a test can hold (the manifest, the imports, the entries, a fixture per state, no `<style>`).

## Adding one

1. A folder `templates/<id>/` with the four kinds of file above; `"$schema": "../template.schema.json"`.
2. `pnpm test:fast tests/unit/aurora-templates.test.ts` holds the manifest to the schema, the
   `entries` to the sources and every state to its fixture.
3. Look at it in the Atlas (`pnpm kit:showcase:dev`, then `#/t/<id>`) in every state and width.
