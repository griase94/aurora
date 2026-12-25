# Aurora for Svelte: notes for agents

`@griase94/aurora-svelte` is Aurora's Svelte 5 package: the components, the
framework-free engines (query, date, money) and the helpers they share. Its
tokens are the sibling package `@griase94/aurora-tokens`, released in
lockstep.

## Install and import

Apps install both packages under the names `@aurora/svelte` and
`@aurora/tokens`, so imports never name the registry scope. Where this
version installs from (the tarballs of its GitHub release, or the npm
registry once a release is published there) is stated in `llms.txt` beside
this file, with the `package.json` entries to copy; `docs/CONSUMING.md` in
the repository says how `aurora-pin` writes and verifies them.

Import only through an entry; deep paths and `.svelte` files are not part of
the package:

- `@aurora/svelte/<family>`: one entry per component family
  (`@aurora/svelte/button`, `@aurora/svelte/dialog`, …). Each exports its
  components by name, with an `XxxProps` type beside each.
- `@aurora/svelte/query`, `/date`, `/money`: the engines. Server-safe.
- `@aurora/svelte/money-display`: the `Money` component and its formatting.
- `@aurora/svelte/parse/iban`: IBAN parsing without the field. Server-safe.
- `@aurora/svelte/tone`: the Tone vocabulary with its glyph components;
  `@aurora/svelte/tone/vocabulary` is the same vocabulary without
  components, for server code and plain Node.
- `@aurora/svelte/utils`, `/a11y`, `/motion`, `/actions`: `cn`, the
  announcer, the motion helpers and the Svelte actions.
- `@aurora/svelte/locales/<lang>`: a message pack (`en`, `de`).
- `@aurora/svelte/sveltekit`: the router adapter for SvelteKit apps. It is
  the only entry that needs the optional peer `@sveltejs/kit`: 2.21 or
  later (the adapter needs `$app/state`, from 2.12; `bits-ui`'s `runed`
  asks for 2.21), or 3. CI builds an app on each major.
- `@aurora/svelte/<family>/<file>.css`: a family's own stylesheet, where a
  family has one.

## The API charter

Every public component follows `CHARTER.md` (in this package). In short:

- `value` + `bind:value` + `onValueChange(value)`; `open`/`onOpenChange`; `checked`/`onCheckedChange`. Control a value with a function binding, `bind:value={() => v, (next) => …}`; the callback fires for user changes only.
- `ref` is bindable; `class` is merged on the root; other attributes (`id`, `aria-*`, `data-testid`) pass through to the root.
- Native `aria-*` only; inner parts through compound parts or `<part>Props`.
- `data-slot` on every part; `data-state` uses Radix words; booleans are `data-disabled`, `data-invalid`, ….
- `size`: `sm | md | lg` (`xl` kiosk); `tone`: the Tone vocabulary; `variant`: visual style only.
- Callbacks are camelCase `onXxx`; named actions `onConfirm`, `onCommit`, `onDismiss`.
- Snippets: `children`, `item`, `empty`, `leading`, `trailing`, `actions`. Collections: `items`, `getKey`, `getLabel`.
- Words come from the context's messages (override with a `messages` prop); numbers and dates use the app's locale, never a literal one.
- Data-entry controls take `name` and submit through a native control; ids come from `$props.id()`; layout uses logical start/end, not left/right.

Components written before the charter may still break a rule; `CHARTER.md` says how they are tracked.

## Peers

`svelte` 5, `tailwindcss` 4, `@lucide/svelte`, `svelte-sonner`, and
optionally `@sveltejs/kit` 2.21+ or 3 (kit 3 itself needs `svelte` 5.57.1+).
Resolve `svelte`, `bits-ui`, `@lucide/svelte`,
`svelte-sonner`, `tailwind-merge` and `@internationalized/date` once in the
app (Vite `resolve.dedupe`): a second copy splits their contexts.

## Styles

To find a token or its utility class by what you need ("muted text", "warning background"), read
`node_modules/@aurora/tokens/AGENTS.md`; searching the stylesheets also turns up old names.

The components are written in Tailwind 4 utilities against Aurora's tokens.
One import brings everything they need, with no `@source` of the app's own
for Aurora (the entry scans the package itself):

```css
@import "@aurora/svelte/css"; /* layer order, tokens, kit styles */
@import "@aurora/svelte/fonts.css"; /* optional: the self-hosted Inter */
@import "tailwindcss"; /* the app's own Tailwind */
```

plus `data-aurora-brand="aurora"` on the root element, and beside it
`data-aurora-mode="dark"` for Dark or `"system"` to follow the device (an older
app has `data-theme="aurora"` and `class="dark"` there; both still count).
Aurora comes BEFORE Tailwind: its first line fixes the cascade layers, and a
layer keeps the place of its first mention, so after Tailwind's own statement
every `aurora.*` layer would land behind `utilities`. A brand of the app's own
is a stylesheet under `[data-aurora-brand="<id>"]` that `createBrand` writes
from its colours: the skill `aurora-theming` has the steps.

- `@aurora/tokens/tailwind.css`: the tokens as a Tailwind theme (the Aurora
  theme's values and the bridge onto Tailwind's namespaces). The CSS entry
  imports it; a page with no Aurora component can import it alone.
- `@aurora/tokens/aurora.css`: the Aurora theme's values only.
- `@aurora/svelte/<family>/<file>.css`: a family's own stylesheet; its
  component imports it, so an app never does.

The three fixtures in Aurora's repository under `examples/` (SvelteKit, plain
Vite, a hostile legacy app) are the working references.

## Skills

This package ships agent skills in `skills/`, and `pnpm exec aurora-skills` copies them into
the app's `.claude/skills/`; run it after every version bump and commit the folder.

- `aurora-building-screens`: the screen rules (layout, pinned regions, forms, toasts, dialogs,
  lists, the phone and desktop check). Load it first when you build or change a screen.
  A screen is looked at in five widths, 390, 744, 1024, 1440 and 3440 px, Light and Dark.
- `aurora-reviewing-screens`: a review of a screen, with findings by file, line and rule.
- `aurora-theming`: how the app or one part of it looks. Mode, density, the look axes with
  their presets, and a brand; never a restyled component.
- `aurora-upgrading`: moving the app to a new version.
- `aurora-reporting-gaps`: when the library lacks something. It keeps the app's context in
  the app, drafts a neutral issue, shows it to a person on a page and files it on that
  person's yes for the text they saw. `"filing": "reviewed"` in `.aurora/settings.json`, which
  only a person sets, lets a second reader's review stand for that yes, for issues and for answers on them. Nothing about an app
  ever reaches this package's public repository.
- `aurora-learning`: one sentence on a fault an app met and one on what is right, for the next
  app; and `aurora-skills learn news <app>`, the faults other apps had that this one has too.
  It writes to a private folder of the person's, never here.

When one of these skills sent you wrong or left out what you needed, write one line into
the app's `.aurora/skill-notes.md` (the skill, the Aurora version, what it said, what was
right). The next upgrade shows those lines to a person, and they reach the library as issues.

## Screen templates

This package ships whole screens as source in `templates/`. Before building a screen, run
`pnpm exec aurora-templates list` and start from the template whose "use when" fits:
`aurora-templates show <id>` explains it, `aurora-templates add <id> --to <dir>` copies it into the
app. The copy is the app's own from then on. What to do with the copy, step by step, is
in the skill `aurora-building-screens` (its reference `templates.md`).

## The agent index

- `catalog.json`: for choosing. Every component with when to use it, when not, what
  instead, what to ask first and what else people call it, plus the decision tables for
  components that share a job. Read it through the bin:
  `pnpm exec aurora-skills choose "<what the person does>"` and
  `pnpm exec aurora-skills component <Name>`. The second also prints the import, every
  prop with the values it takes, and an example.
- `kit.json`: what `component` reads the import, the props and the example from. Large:
  ask the command, not the file.
- `llms.txt`: how to install and set up, and every component in one line with its import.
- `DESIGN.md`: how Aurora looks and why: colours, type, space, depth, the named rules, and
  who decides what (the library, the app, the brand). An app's own `DESIGN.md` says only what
  the app chose and points here, so it never describes an older Aurora.

The first three are generated from the sources by the Handbook's `kit:gen`; pages that
`kit.json` and `catalog.json` name are on the docs site, not in this package.
