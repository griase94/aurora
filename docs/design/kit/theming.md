# theming.md: Aurora's tokens, brands and modes

How theming works and how to make a brand. Why each value is what it is:
[`docs/design/tokens/README.md`](../tokens/README.md). The decisions are the
library decision records L005 (tiers, prefix, `light-dark()`) and L006 (brands
as data, `createBrand`), which are not published here yet.

Source of truth:

- `packages/tokens/src/lib/tokens/`: the token list. `core.ts` (the same in
  every brand), `brand-slots.ts` (the brand contract with the default
  brand's values), `product.ts` (the product tier, deprecated),
  `tailwind.ts` (utility name to token).
- `pnpm tokens:gen` writes from it: `core.css`, `brands/default.css`,
  `brands/neutral.css`, `aliases.css`, `product.css`, `aurora.css` (all of
  them in one file), the colour and shadow lines of `tailwind.css`, and
  `tokens.json` (DTCG), `deprecated.json` (`{ version, names: { "--old": { replacedBy, since } } }`, `replacedBy` null when removed without successor) and `custom-properties.json` (`{ version, names: { "--x": { source } } }`, the first sheet that declares the name). Never edit a generated file.
- `packages/tokens/src/lib/brand/`: `createBrand`, the contrast contract and
  the delivery helpers.
- `packages/svelte/src/lib/styles/foundations.css`: spacing and icon roles.
  `packages/svelte/src/lib/styles/motion.css`: the motion ladder.

## 1 · Tiers

| Tier   | Prefix                  | What it is                                             | Who reads it       |
| ------ | ----------------------- | ------------------------------------------------------ | ------------------ |
| `ref`  | `--au-ref-*`            | a primitive: a literal colour, a ramp step             | roles only         |
| `sys`  | `--au-*`                | a role: surface, ink, edge, tone part                  | components         |
| `comp` | `--au-<component>-*`    | one component's knob (button, pill, chart, skeleton, icon tile, shell ground) | that one component |
| brand  | the same `--au-*` names | the slots a brand fills                                | components         |

A core role holds a reference or a formula, never a colour literal.
Literals live in primitives (the status tones) and in brand slots.

Roles, by family:

- **Surfaces**: `--au-surface` (page), `-raised` (card), `-overlay`,
  `-sunken`, `-hover`, `-hero`, `-glass`, `-glass-bar`; `--au-scrim`;
  `--au-shell-ground`.
- **Ink**: `--au-ink-1` to `--au-ink-4` (4 is for marks, never text).
- **Edges**: `--au-edge`, `--au-edge-input`, `--au-edge-hairline`,
  `--au-edge-rule` (the rule above a total, firmer than the hairline),
  `--au-field-edge[-hover|-readonly]` (a share of the brand's
  `--au-field-edge[-hover|-readonly]-strong`, see Look axes),
  `--au-button-edge` (a neutral outline button, on the same axis),
  `--au-control-edge`.
- **Primary**: `--au-identity` (the brand's own colour, never text),
  `--au-primary-fill`, `-on`, `-text`, `-partner`, `-tint`, `-on-tint`,
  `-tint-hover`, `-edge`; `--au-focus-ring`; `--au-selection`; the
  `--au-gradient-brand*` ramps. Two sources feed the derived parts:
  `--au-primary-tint-source` (the tints) and `--au-primary-mix-source` (the
  edge, a chosen row's edge, the brand dot and the text highlight). A generated
  brand takes the first from its ramp's solid step, and the second too where its
  own colour does not stand 3:1 off the card, so a yellow seed in Light and a
  navy one in Dark still give a tint, an edge and a highlight that show. The tint of a chosen thing
  has a source of its own, `--au-selected-tint-source`: by default the chosen
  fill in Light and the brand tint's source in Dark, where a pink fill mixed
  that dark turns brown; in a generated brand the brand tint's source in both,
  because that one is solved until the ink on it holds 4.5:1. In a mode where
  that tint is hardly told apart from a row under a pointer the source is a step
  further on the brand's ramp, in a brand with hardly any hue `--au-ink-3`. Its label is
  `--au-selected-text`: the brand's text ink, or `--au-ink-1` in a generated
  brand where that ink is nearly grey and would be paler than the labels that
  are not chosen.
- **Status tones**, fixed across brands: `--au-{critical|warn|info|success}`
  with `-mark`, `-text`, `-tint`, `-on-tint`, `-edge`, `-tile`, and
  `-fill`/`-on-fill` for all four (warn's on-fill is dark ink: white
  measures under 2.2:1 on amber); `-fill-hover` for critical, info and
  success; `-tint-hover` for critical. `--au-neutral-{tint|on-tint|edge|tile}`,
  `--au-open-{mark|tint|on-tint}`. Not built yet (follow-up "tone matrix"):
  warn `-fill-hover`, open `-text`/`-edge`/`-fill`, neutral `-mark`/`-text`/
  `-fill`, and `--au-primary-fill-hover` (the button's hover is the duo
  shift today).
- **Elevation**: `--au-elev-0` to `--au-elev-4` and their `-lip`, `-surface`,
  `-drop` parts.
- **Shape and type**: `--au-radius` (the base radius, a brand slot: a
  generated brand sets its control radius, the default brand keeps
  `0.625rem`), `--au-radius-{inner|control|surface|stage}`, `--au-font-sans`.

**Tints** are one formula: `color-mix(in oklab, X var(--au-tint-mix),
var(--au-tint-plane))`. Retune the mix or the ground, never a tint. The ground
is `--au-tint-ground`, and in Dark on an overlay a darker step of it (section 4). The tints
of critical, warn and success take their space and their Light share from the
`tones` axis (section 4). In Dark critical takes 24 % of a cooler red
(`--au-tones-critical-8`): a share of its fill turns brown there, like a warning.

- **Data**, the same in every set of status tones: `--au-chart-{negative|positive}`
  with `-tint`, and `--au-chart-negative-strong`. A balance that stands as a
  figure reads `--au-figure-{negative|positive}` (its text), `-mark` (its curve,
  dot or bar) and `-tint` (a chip or an area). A figure below zero is no error,
  so it wears no status tone. One above zero keeps the strong ink. A brand's
  stylesheet may set them.

### Tailwind

Utility names are stable: `bg-card`, `text-ink-500`, `border-field-edge`,
`shadow-elev-2`. The generated region of `tailwind.css` points each at its
token (`--color-card: var(--au-surface-raised)`); no line points at itself.
`cn()` knows the role scales through `withFoundationsMerge` and
`withTypeMoneyMerge` (`packages/svelte/src/lib/utils.ts`).

### Old names

Every pre-`--au-` name still resolves, as a generated alias, deprecated
since 0.1 and kept until a cleanup release removes them together
(`ALIAS_WINDOW` in the token list;
`aliases.css`; the table is on the Handbook page Foundations/Theming and
brands). Reading one works. **Setting one is not enough any more**: the
utilities and the formulas read the `--au-*` token, and an alias resolves on
the element that declares it. To move a token for a subtree, set the
`--au-*` token and restate the old name beside it:

```css
.quote {
  --au-surface-raised: var(--au-surface-sunken);
  --card: var(--au-surface-raised); /* until the aliases are removed */
}
```

A role made from another one resolves on the brand scope, so it does not follow
such a move: a field in that part keeps its white ground in Light
(`--au-field-ground`, made from `--au-surface-raised`). Set the role there too
where it should follow; in Dark it is a layer and follows any surface.

## 2 · Modes

A colour is written once: `--au-surface-hero: light-dark(#faf7fb,
var(--au-surface-sunken))`. `color-scheme` picks the half:

| On the brand scope                   | Mode                             |
| ------------------------------------ | -------------------------------- |
| nothing                              | Light                            |
| `.dark` or `data-aurora-mode="dark"` | Dark                             |
| `data-aurora-mode="system"`          | the operating system's, no flash |

Values that are not colours (a shadow's geometry, `--au-tint-mix`) have a
Dark block; the generator writes it for the explicit switch and for system
mode. `dark:` utilities follow the same switches. An app that offers an
explicit choice stores it under its own cookie name and stamps the switch
on the server (`resolveMode`, `shouldRenderDark` in `@aurora/tokens`).

A colour pair with an `oklch()` literal in either half is the exception: it
is written as a base value and a Dark block too, because a build's CSS
minifier (Lightning CSS in Vite) adds a `lab()` fallback copy of such a
declaration and converts every colour in it, white included.

`light-dark()` needs Chrome 123, Firefox 120 or Safari 17.5; a consumer's
build lowers it for the browsers it targets. The app frame sets Aurora's floor
higher, at Chrome 129, Firefox 133 and Safari 18.4: in older versions a size
container holds `position: fixed` content, so the bottom bar and the drawer
would stand at the end of the page instead of the screen. A stylesheet from
`createBrand` is served without a build, so it writes plain values and a
Dark block instead.

### Nested scopes

The mode changes only at a scope. A scope inside a Dark page that carries no
switch of its own is Light, so a nested scope restates its mode:

```html
<html data-aurora-brand="aurora" class="dark">
  …
  <section data-aurora-brand="neutral" data-aurora-mode="dark">…</section>
</html>
```

`dark:` utilities agree: they are off below a nested Light scope, for two
levels of scopes (CSS cannot name the nearest ancestor). A subtree that only
sets `color-scheme` switches no mode: unlowered, the roles written with
`light-dark()` would follow it and those with a Dark block would not, and a
production build (which lowers `light-dark()`) follows neither. Want a light
paper in a dark page? Make it a scope with its own mode.

**Known dev-only difference (an open question).** In `vite dev`
nothing lowers `light-dark()`, so a `color-scheme` island does flip the
roles written with it: about 70 of 124 colour utilities in a probe. DocSheet
sets `color-scheme: light` (`packages/svelte/.../doc-sheet/DocSheet.svelte`),
so in dev its kit-token children paint the Light half on a Dark page, while
a production build and main paint Dark. Users never see it; a developer sees
a page that differs from the one that ships. Until the owner rules (every
pair as a base value plus a Dark block, or keep `light-dark()`), treat a
`color-scheme` island as dev-only noise and check it in a production build.

## 3 · Brands

A brand is a value per slot of the brand contract, on the element that
carries `data-aurora-brand="<id>"` (the older `data-theme` is still read).
The default brand fills every slot at zero specificity, so a brand file
names only what it changes.

**Write one by hand**: custom properties only, the slots you change.

```css
@layer aurora.tokens {
  [data-aurora-brand="kranich"] {
    --au-identity: #0f766e;
    --au-primary-fill: #0f766e;
    /* The button's second colour and the tints mix from it: left out, it stays Aurora's magenta. */
    --au-primary-partner: var(--au-primary-fill);
    --au-primary-text: light-dark(#0f766e, #5eead4);
  }
}
```

**Generate one from data** (a build script, for an app's own brand):
`renderBrandCss({ id, values })` from `@aurora/tokens/generate`, with the
contract walked in a test (`checkContrast(values)` from
`@aurora/tokens/brand`; an app that offers `pop` passes
`{ tones: ["classic", "pop"] }` as well).

**Generate one from two colours** (a tenant, at runtime):

```ts
import {
  createBrand,
  brandStyleTag,
  brandAttributes,
} from "@aurora/tokens/brand";

const brand = createBrand({
  id: "kranich",
  primary: "#0f766e",
  accent: "#f59e0b",
});
brand.css; // one unlayered rule: [data-aurora-brand="kranich"] { … }
brand.hash; // the cache key
brand.diagnostics; // what the contrast solver moved, and why
brand.mail.light.tokens; // solid hex per role, for mail
brand.pdf; // 0..1 RGB and the font key, for a PDF renderer
brand.ramps; // 12 steps per hue and mode, as data (not in brand.css)
```

Deliver it without inline script: `brandStyleTag(brand, { nonce })` in the
head, or serve `brand.css` under `brandStylesheetPath(brand)` (immutable,
the hash is in the URL) and link it. Put `brandAttributes(brand)` on the
root. `applyBrand(element, brand, mode)` previews a brand on one element.

The button fill stands 3:1 off the card and the page grounds in both modes
(a pale seed deepens in Light, a dark one lifts in Dark; a grey seed takes
the ink), the less hue a seed has the nearer its links are to the strongest ink, in Dark
a seed that would not show on the card is a step of its ramp in edges, selected
rows and the gradients, a grey seed gives grey neutrals, the brand tint shows on the card
(ΔEok >= 0.02), ink-3 stays at least 1.3:1 from ink-2, and a pair the solver
cannot fix is an `error` diagnostic. When an ink fails on the brand tint,
the tint's source moves, not the ink tier. A diagnostic runs from a role's
first value to the one the brand ships. A seed outside sRGB keeps its wide
value in a Display-P3 block. Every field of the input is checked first; a
wrong one throws an English sentence naming it. `BrandInput` (an id and at most eight inputs: `primary`,
`accent`, `neutral`, `radius`, `font`, `ground`, `mode`, `logo`) is
experimental. Status tones are not brandable.

## 4 · Look axes

A look axis is a choice about how the interface looks that an app makes for
all of it and may make again for a part of it. It is an attribute on any
element, `data-aurora-<axis>`, with named presets and `custom`; the nearest
one wins, like `data-aurora-density`. A preset is a set of knobs: plain
numbers or a keyword, and in `tones` literal colours too. A role is a formula, the same in every brand, that reads the knobs
and the brand's slots. So an axis works in every brand, in Light and Dark, and
under a brand stylesheet that is served without a build.

The table of axes is `LOOK_AXES` (`packages/tokens/src/lib/tokens/types.ts`):
attribute, presets, default, and, where it has one, the preset
`prefers-contrast: more` takes. A knob is a row in `core.ts` with its value per preset. `pnpm tokens:gen` writes
the scopes; it also restates, on every scope of an axis, the roles that read
its knobs and their old names, because a formula resolves on the element that
declares it.

### `edges`: how firmly a field draws its outline

| `data-aurora-edges` | What it is for |
| --- | --- |
| `quiet` | a hairline frame: the field is told by its fill, its label and its hover and focus states; the calmest screen |
| `regular` | the default: a frame one can find at a glance that does not outweigh the content |
| `strong` | the brand's full edge, 3:1 on the card and the page grounds, except on the default brand's Dark page ground (2.98:1) |
| `custom` | nothing is set: the element sets the knobs itself |

Only `strong` reaches 3:1 for a field's outline at rest. `regular` and `quiet`
rest below it on purpose: a field is also told by its fill, its label, its
value or placeholder, and its hover and focus states. An app that must meet
WCAG 1.4.11 by the outline alone sets `data-aurora-edges="strong"` on its
root, and `prefers-contrast: more` sets it for the person who asks.

| Knob | quiet | regular | strong | What it is |
| --- | --- | --- | --- | --- |
| `--au-edges-rest` | 20% | 44% | 100% | the share of `--au-field-edge-strong` a field rests on |
| `--au-edges-hover` | 34% | 52% | 100% | the share of `--au-field-edge-hover-strong` under a pointer |
| `--au-edges-readonly` | 30% | 55% | 100% | the share of `--au-field-edge-readonly-strong` |
| `--au-edges-action` | 20% | 44% | 100% | the share of `--au-field-edge-strong` a neutral outline button rests on (`--au-button-edge`): as firm as the field beside it |
| `--au-edges-mark-width` | 1.5px | 1.5px | 2px | the edge width of a checkbox or radio mark |

Fields read `--au-field-edge` and its hover and read-only steps; the secondary
Button and the toolbar buttons read `--au-button-edge`, and so does the edge of
a filter or toggle pill (`--au-pill-edge`). Checkbox, RadioGroup, OptionGrid
and the filter menus' check marks read `--au-edges-mark-width`.

**Per app**, on the root; **per use**, on any part of it:

```html
<html data-aurora-brand="aurora" data-aurora-edges="quiet">
  …
  <form data-aurora-edges="strong">…</form>
</html>
```

**Custom.** The element sets the knobs, inline or in its own CSS, and
everything below inherits them. A knob it leaves out keeps the value of the
scope around it, or the default preset's where there is none. Write a plain
value, never a `var()`.

```css
.booking-form {
  /* <form class="booking-form" data-aurora-edges="custom"> */
  --au-edges-rest: 35%;
  --au-edges-hover: 45%;
  --au-edges-readonly: 45%;
  --au-edges-action: 35%; /* the buttons and pills beside the fields: the same line */
}
```

**More contrast.** Under `prefers-contrast: more` every scope takes the
`strong` values, a custom one too (the generated rule is `!important`, so it
also holds over inline knobs). Forced colours need nothing: the system paints
the borders.

**Marks are not on the axis.** The outline of a checkbox, a radio or a switch
is the control itself, with no label or fill inside it that says so.
`--au-control-edge` therefore keeps 3:1 in every preset, and only the width of
a mark is a knob.

**A brand that sets the role pins it.** `--au-field-edge`, `-hover` and
`-readonly` were brand slots before they became roles. A brand that still sets
one keeps that exact edge on its own scope: `data-aurora-edges` on the brand
element does not move it, and neither does `prefers-contrast: more`. An
element below that carries `data-aurora-edges` is a scope of its own again and
takes its share of the strong slot. `renderBrandCss` fills that slot from the
old name when the values give only the old one; in a hand-written or cached
stylesheet it stays the default brand's.

The old names are deprecated. A hand-written brand that sets one of them runs
`pnpm exec aurora-codemods --rule field-edge-slots --write src`. Pinning is no
way to keep a look: with the rest edge alone pinned, the hover edge is still a
share of the default brand's and can come out lighter than the pinned one. The
secondary Button, the toolbar buttons and the pills read `--au-button-edge`, a
share of `--au-field-edge-strong`, so a pinned field edge reaches them only
where that slot holds the brand's value: in a brand from `renderBrandCss` or
`applyBrand`, which fill it from the old name. It does not in a hand-written
stylesheet that sets only the old name, or in one generated before the slots
were renamed (generate that one again): there the buttons keep the default
brand's edge beside the pinned fields. And where it reaches them they take the
preset's share of it (44 % at `regular`), so beside a pinned field they match
only at `strong`. A brand's own edge reaches fields, buttons and pills alike,
in every preset, only through the `-strong` slots.

**What `strong` is.** Fields and the secondary Button drew the brand's full
edge before the axis existed, so under `strong` they look as they did. Toolbar
buttons and pills had a lighter edge of their own; under `strong` they take the
full edge too, because the preset means 3:1 on every outline of a row.

**The older field presets.** `data-field-style="crisp"` and `"flat"` set the
field roles on a subtree and still work for whatever reads the field edge
(fields, radio cards). They do not move buttons: the secondary Button and the
toolbar buttons followed them while they read the field edge, and read
`--au-button-edge` now, so a button inside such a subtree keeps the edge that
`data-aurora-edges` gives it. Pills never followed them.
They are deprecated in favour of the axis: `crisp` is close to `strong`, `flat`
to `quiet`. Replace the attribute, do not add the axis beside it: left on the
element, the preset still sets the fields.

### `depth`: how far a button is raised

| `data-aurora-depth` | What it is for |
| --- | --- |
| `flat` | tone and line: of the buttons, only the primary is raised |
| `raised` | the default, and what a Button looks like without the attribute: critical and success are raised the way the primary is, with a lip and a drop in their own colour, and a secondary one rests on a contact shadow |
| `custom` | nothing is set: the element sets the knobs itself |
| `soft` | deprecated: only the contact shadow under a secondary Button; critical and success are flat fills. Use `raised` or `flat` |
| `plastic` | deprecated: `raised`, and a secondary Button is a key with a top light, a face and an underside. Use `raised` |

| Knob | flat | soft | raised | plastic | What it is |
| --- | --- | --- | --- | --- | --- |
| `--au-depth-commit` | 0% | 0% | 100% | 100% | the share of its lift a filled commit other than the primary wears |
| `--au-depth-contact` | 0% | 100% | 100% | 100% | the share of the contact shadow under a neutral button |
| `--au-depth-key` | 0% | 0% | 0% | 100% | the share of the key (top light, face, underside) a neutral button wears |

The Button reads the roles: `--au-button-critical-elev`, `-elev-hover` and
`-press`, the same three for `success`, and `--au-button-secondary-elev`,
`-press` and `-face`. An IconButton with one of these looks wears them too.

**Which value.** `raised` gives a commit in its own colour, a deletion or an approval, the
grammar of the primary: it stands where it is the one commit of its view. Beside a primary, the primary
leads by its fill and no longer by its depth. `flat` is for an app of tone and line, where the primary
alone is raised. A deprecated value works until a cleanup release; `custom` keeps its look: `soft` is
`--au-depth-commit: 0%`, `--au-depth-contact: 100%` and `--au-depth-key: 0%`, `plastic` is all three at `100%`.

**What has no depth.** The tinted, ghost and link looks; a primary with a fill of its own
(`--au-button-fill`), which has no glow either; toolbar buttons, which wear the
secondary's edge, and the sort button beside them, in every value. Surfaces
follow in a later release.

**Per app**, on the root; **per use**, on any part of it:

```html
<html data-aurora-brand="aurora" data-aurora-depth="flat">
  …
  <section data-aurora-depth="raised">…</section>
</html>
```

**Custom.** The element sets the knobs, as with `edges`: plain numbers, never a
`var()`; one it leaves out keeps the value of the scope around it.

```css
.control-panel {
  /* <section class="control-panel" data-aurora-depth="custom"> */
  --au-depth-commit: 60%;
  --au-depth-contact: 100%;
  --au-depth-key: 40%;
}
```

**The primary button is not on the axis.** It is the one thing a screen is
built around, so it keeps its full depth in every value and no preset switches
it off. A brand still moves it, through its own slots:
`--au-button-primary-lip`, `-elev`, `-elev-hover` and `-press`.

**A flat primary.** A brand takes the lift off its primary button with
`FLAT_PRIMARY`. Set `data-aurora-depth="flat"` with it, then no button is raised:
under the default the buttons beside it would be raised and the primary flat.
It has a cost: the one action a screen is built around no longer stands out by
depth, only by its colour. Two glows are separate. A selected pill keeps its own,
the slot `--au-glow-brand`. The completion moment of the primary keeps its check
and loses its glow, which is the hover shadow (critical and success keep
theirs); to have one, set `--bloom-shadow` on the brand scope.

```ts
import { renderBrandCss } from "@aurora/tokens/generate";
import { FLAT_PRIMARY } from "@aurora/tokens/tokens";

const values = { ...brand.values, ...FLAT_PRIMARY };
renderBrandCss({ id: brand.id, values }); // or applyBrand(element, { id: brand.id, values })
```

A brand written by hand sets the four properties:

```css
[data-aurora-brand="kranich"] {
  --au-button-primary-lip: inset 0 0 0 0 transparent;
  --au-button-primary-elev: 0 0 #0000;
  --au-button-primary-elev-hover: 0 0 #0000;
  --au-button-primary-press: 0 0 #0000;
}
```

**States.** A disabled or gated button has no shadow and no face in any value. A
focused one has no shadow at rest or under a pointer; while it is pressed it
shows the press shadow, as the primary does. `prefers-contrast: more` changes nothing here:
depth is never the only cue. Forced colours drop shadow and face.

**What `flat` is.** Secondary, critical and success buttons look as they did
before the axis.

**In a role.** A role that reads a knob has one value for both modes, because an
axis scope cannot tell which mode it is in. A shadow layer that differs by mode
writes the difference inside the value, as `light-dark()`.

### `tones`: how lively the status tones are

| `data-aurora-tones` | What it is for |
| --- | --- |
| `classic` | the default: a sober red, amber and green that sit back behind the brand |
| `pop` | a livelier traffic light: a rose red in text and marks, a sunnier amber, a fresher green, and grounds that carry the colour |
| `custom` | nothing is set: the element sets the knobs itself |

The axis moves critical, warn and success in every role they have: fill, text,
mark, tint, edge and tile, and what reads one of them, such as the lift of a
raised critical button. Both sets hold the contrast contract in Light and Dark
on the default brand; the one known gap is `classic`'s: its warn text measures
4.42:1 on the Light page ground of that brand. `createBrand` solves and measures
both sets and warns per set when a primary sits too close to a status fill;
`checkContrast` walks the sets its `tones` option names, `classic` alone by
default.

| Knob | classic, Light / Dark | pop, Light / Dark | What it is |
| --- | --- | --- | --- |
| `--au-tones-critical-8` | `#dc2626` / `#fe135f` | `#e11d48` / `#f43f5e` | the tone the critical tint is drawn from, in Light the edge and the tile too |
| `--au-tones-critical-9` | `#dc2626` / `#d32f2f` | `#d90d14` | the fill behind white |
| `--au-tones-critical-10` | `#b91c1c` / `#be2a2a` | `#b90a10` / `#c20b11` | the fill under a pointer |
| `--au-tones-critical-11` | `#b91c1c` / `#ff7777` | `#b41039` / `#ff7682` | text; in Dark the edge and the tile are drawn from it |
| `--au-tones-critical-mark` | `#dc2626` / `#ff7777` | `#e11d48` / `#f43f5e` | the mark: a dot, an icon |
| `--au-tones-warn-9` | `#f59e0b` | `#fdb913` | the fill, and the tone the tint, edge and tile are drawn from |
| `--au-tones-warn-10` | `#ba7c16` | `#b57209` | the mark in Light; Dark takes the fill |
| `--au-tones-warn-11` | `#b45309` / `#fbbf24` | `#a85207` / `#ffc933` | text |
| `--au-tones-warn-12` | `#451a03` | `#3d2200` | the dark ink on the fill |
| `--au-tones-success-8` | `#0d7654` / `#4dd3a5` | `#1acb26` / `#3ed97b` | the tone the tint, edge and tile are drawn from |
| `--au-tones-success-9` | `#0d7654` | `#007608` / `#007e47` | the fill behind white, and the mark in Light |
| `--au-tones-success-11` | `#0d7654` / `#4dd3a5` | `#007608` / `#3ed97b` | text, and the mark in Dark |

| Share of the tone, in Light | classic | pop |
| --- | --- | --- |
| `--au-tones-critical-tint` | 13% | 15% |
| `--au-tones-critical-tint-hover` | 20% | 19% |
| `--au-tones-critical-edge` | 40% | 42% |
| `--au-tones-critical-tile` | 15% | 12% |
| `--au-tones-warn-tint` | 13% | 22% |
| `--au-tones-warn-edge` | 60% | 80% |
| `--au-tones-warn-tile` | 20% | 20% |
| `--au-tones-success-tint` | 13% | 20% |
| `--au-tones-success-edge` | 40% | 50% |
| `--au-tones-success-tile` | 15% | 16% |

Dark keeps one share per role in every set. `--au-tones-mix` is the colour
space of these mixes: `oklab` in `classic`, `srgb` in `pop`, where a rose stays
a rose in its tint.

The primitives `--au-ref-critical-*`, `--au-ref-warn-*` and
`--au-ref-success-*` read the knobs, and the roles read the primitives.
`--au-ref-critical-chart` is data and reads none.

**Per app**, on the root; **per use**, on any part of it:

```html
<html data-aurora-brand="aurora" data-aurora-tones="pop">
  …
  <section data-aurora-tones="classic">…</section>
</html>
```

**Custom.** The element sets the knobs: a literal colour, `light-dark(a, b)`
where the modes differ, a share, never a `var()`. One it leaves out keeps the
value of the scope around it. Check what you set: no preset promises anything
for it.

```css
.control-room {
  /* <section class="control-room" data-aurora-tones="custom"> */
  --au-tones-warn-9: #ffb000;
  --au-tones-warn-11: light-dark(#8f4a00, #ffc94d);
  --au-tones-warn-tint: 18%;
}
```

A production build lowers `light-dark()` on the element that declares a colour.
A preset restates its colours on a brand scope inside it, so a Dark island in a
Light page is right. A `custom` scope cannot: a mode island of the other mode
inside it inherits the outer half of every colour pair of the axis, not only of
those the app changed. Such an island carries a named preset, or the app
restates all colour knobs of the axis on it; `data-aurora-tones="custom"` on the
island alone does not help.

**What is not on the axis.** Info, the neutrals and the brand's colours; and
data: the chart roles and the figure roles have one value in every set. So
under `pop` a status green and a data green differ in hue: one is a judgement,
the other a quantity.

**When not to take `pop`.** Where a sober register asks for restraint, or under
a brand whose primary is itself a rose, a crimson or a leaf green. The default
brand's magenta is close to that: there a critical tint and a brand tint part by
lightness, icon and word, hardly by hue. And not where a loss and an error stand
on one page: in Light the critical text of `pop` and `--au-figure-negative` look
the same, so only the sign, the word and the place tell them apart. Such an app
stays on `classic`, where the two are close as well but not the same. In Dark the
error of `pop` is nearly that of `classic`; its amber and green differ more.
Colour is never the only sign: a status keeps its icon, its word or its sign.

### `marks`: how a status pill draws its sign

| `data-aurora-marks` | What it is for |
| --- | --- |
| `plain` | the default: the check and the cross stand alone, the pill is their frame; the i keeps its ring, the warning its triangle |
| `outline` | the circled glyphs a Callout draws |
| `solid` | filled shapes with the sign cut out: found from across the room, loud in a long list |
| `custom` | nothing is set: the element sets the knobs itself |

| Knob | plain | outline | solid | What it is |
| --- | --- | --- | --- | --- |
| `--au-marks-frame` | 0 | 1 | 1 | 1 frames the check and the cross; a filled mark always has its shape |
| `--au-marks-fill` | 0 | 0 | 1 | 1 fills the shape and cuts the sign out |

At 12px a circle and the sign in it are two pixels apart, so the circled check,
the i and the octagon look like one ring with a speck. Under `plain` every tone
has an outline of its own. The axis reaches the StatusPill and what is built on
it; a Callout, a toast and a medallion are larger and keep their glyphs, and a
pill with an `icon` of its own keeps that.

### `status`: whether a status pill has an edge

| `data-aurora-status` | What it is for |
| --- | --- |
| `plain` | the default: a soft fill and nothing round it, quieter than the names and amounts beside it |
| `edged` | a hairline in the tone, for pills on a card or a row with a colour of its own; also what `prefers-contrast: more` takes |
| `custom` | nothing is set: the element sets the knob itself |

| Knob | plain | edged | What it is |
| --- | --- | --- | --- |
| `--au-status-edge` | 0% | 100% | the share of its tone's edge a status pill draws |

The edge is drawn in the pill's border, which is there in both, so the choice
moves nothing. A ProblemFlag is a status pill and follows. A Callout is not on
this axis: it is a block of the page, and its `container` and tone say whether it
has an edge. Nor is a filter pill: its edge is all that makes it a shape at rest.

### `gated`: how a filled button waits

| `data-aurora-gated` | What it is for |
| --- | --- |
| `tint` | the default: a pale ground and a label in the act's own colour, the same recipe for primary, critical, success and a fill of the caller's |
| `outline` | a dashed edge and a label in the act's colour, no ground: the button is a place still to be filled |
| `custom` | nothing is set: the element sets the knobs itself |

| Knob | tint | outline | What it is |
| --- | --- | --- | --- |
| `--au-gated-ground` | 100% | 0% | the share of the pale ground |
| `--au-gated-edge` | 0% | 100% | the share of the dashed edge |

The recipe is in `button.css`, not in a role, because the act's colour can be
the caller's (`--au-button-fill`): 14 % of it in the card in Light, 26 % in
Dark, and a label of 70 % and 45 % of it in the ink. The label keeps 4.5:1 in
both looks on the card, the muted ground and an overlay. A bordered button is
not on the axis: it waits on half the neutral ground with the neutral edge, and one
with a tone keeps 40 % of it in its quiet label. A ghost waits with a quiet label.

A dashed edge is also the sign of a drop zone. In a form with an upload field
keep `tint`.

### `readonly`: what a read-only field keeps of the editable one

| `data-aurora-readonly` | What it is for |
| --- | --- |
| `boxed` | the default: the editable field's box (height, insets, radius, ground) with a quieter edge, the value in ink, a lock at the inline end; for one locked field among editable ones, or a form shown before it can be edited |
| `plain` | the value as a line of text that starts where its label starts: no edge, ground, insets, control height or lock; for a detail page where nothing is editable |
| `custom` | nothing is set: the element sets the knobs itself |

| Knob | boxed | plain | What it is |
| --- | --- | --- | --- |
| `--au-readonly-box` | 1 | 0 | the share of the box: edge, ground, insets and least height are multiplied by it |
| `--au-readonly-lock` | 1 | 0 | the size of the lock, and with it the room it takes |

Two knobs, because the lock is a choice of its own: `custom` with
`--au-readonly-lock: 0` is the box without a glyph. Colours are roles that take
the box's share: `--au-field-edge-readonly`, which is a share of the edges axis
as well, so both attributes work on any element and in any order, and
`--au-field-readonly-ground`. Lengths are no roles: a size, a density and a
row scope each have their own, so the field multiplies its own length by the
knob. Without the token stylesheet the knobs fall back to 1.

```html
<main data-aurora-readonly="plain">…</main>
```

**What stays in both looks.** The focus ring, and an invalid field: the server's
word brings back the box with the red edge and the alert, which stands where
the lock would.

**A hero figure.** A large amount or date is set at a right-hand ruler. Its lock
stands at the other end: in the place of the date's calendar glyph, and before
the sign of an amount. An amount too wide for its field shows no lock. In `plain`
the figure starts where the label starts; a browser without
`field-sizing: content` indents it there.

### `pinned`: how a pinned bar ends

| `data-aurora-pinned` | What it is for |
| --- | --- |
| `fade` | the default: content dissolves into the bar; for calm pages, where bar and page have one colour |
| `line` | a hairline on the bar's edge, the content whole up to it; for dense pages, and bars that read as a place of their own |
| `custom` | nothing is set: the element sets the knobs itself |

| Knob | fade | line | What it is |
| --- | --- | --- | --- |
| `--au-pinned-fade` | 24px | 0px | how far content dissolves before it reaches the bar |
| `--au-pinned-line` | 0% | 12% | the share of the ink in the line, `--au-pinned-edge` |

The bar is opaque in both, and an edge shows only while something is beneath it.
The line lies in the last row of the bar and is 1px high without a fade, gone
with one: a bar has the fade or this line. A phone's bottom bar shows a
hairline with the fade as well: its own, or this one while something is beneath;
it has none while an action bar rests on it. In the app frame the bars follow
the attribute as well; on a sheet the line runs along the sheet's upper edge.
Two fades are no bar's and stay in every
preset: where the sheet ends at its round lower corners, and over a page's line
(`data-takes-bar`) on its way into the top bar's place. In forced colours the
line is a border in the system's text colour.

**Forced colours.** Every scope is `boxed` with its lock, a custom one too
(`packages/svelte/src/lib/styles/form-fields.css`). `prefers-contrast: more`
does not touch the axis.

**Not on the axis.** A checkbox, a radio and a switch keep their dashed edge.
CopyField is no read-only field. A bare native `<select>` has no read-only state
and stays as it is; the `Select` component has one and follows the axis.

A brand that still pins `--au-field-edge-readonly` (see `edges`) keeps that edge
colour on its own element in `plain` too; it does not show, because the edge has
no width there.

### `chosen`: how a chosen filter pill is marked

| `data-aurora-chosen` | What it is for |
| --- | --- |
| `solid` | the default: the brand's fill with its glow; for one row of filters, where the chosen one is found from across the room |
| `tint` | the chosen tint, brand ink and a ring; for lists with several filters on at once, or a view whose primary button should stay the one lit thing |
| `custom` | nothing is set: the element sets the knobs itself |

| Knob | tint | solid | What it is |
| --- | --- | --- | --- |
| `--au-chosen-fill` | 0% | 100% | 100% paints the brand's fill and its glow, 0% leaves the tint and the ring; a value between is a mix no contrast pair covers |
| `--au-chosen-ring` | 1px | 1.5px | the ring of a chosen pill without the fill, and of a chosen All that narrows nothing |

It reaches every pill with that surface: FilterChips in both modes, TogglePill,
and a set filter trigger: tone `a` in both looks, tone `b` under `tint`, where it
is a chosen pill like the others. The size of a pill is the same in both looks.

**Why the tint has a ring.** The tint stands about 1.1 to 1.2:1 off the card. The
ring holds 3:1 in every brand, so the state is a shape as well as a colour. The
label is `--au-selected-text`: the brand's ink, or the strongest ink where a
generated brand's own is nearly grey.

**What stays in both looks.** The chosen All of a list that nothing narrows is an
ink ring, as wide as the ring of a chosen filter under `tint` and no louder than
it. A locked pill that is on keeps the brand tint, a soft edge and its lock.
Forced colours paint the Highlight pair.

**Not on the axis.** The chosen segment of a SegmentedControl, a chosen option
card, the current navigation entry and the chosen day of a calendar have one
look each.

```html
<html data-aurora-brand="aurora" data-aurora-chosen="tint">
```

### `quiet`: what a quiet surface is made of

| `data-aurora-quiet` | What it is for |
| --- | --- |
| `fixed` | the default: the brand's one fixed fill, the same on every ground |
| `outline` | hardly a fill, a firm line in the quiet hue; for dense, factual screens |
| `tint` | a fill in the quiet hue with a fine edge of the same hue; a layer, so it works on a tinted page too |
| `inset` | a surface let into its ground: a shallow fill, shade under the upper edge, light on the lower one; in Dark a firmer line |
| `lift` | what can be pressed is a white tile with a soft shadow, in Dark a step lighter with a lit upper edge; a well or a chip is a pale tint with a firm edge |
| `custom` | nothing is set: the element sets the knobs itself |

A quiet surface is a well, a tile, a neutral chip or a neutral notice: it groups
content and says nothing about its state. The fixed fill of `fixed` is mixed for a
white card. On a page with a colour of its own it can lie closer to the ground than
one can see. There are two kinds: a passive surface (a well, a note, a chip) and a tile
one can press. They look alike in every preset but `lift`, which raises the tile
alone, so what floats can be pressed. The other presets take the brand slot `--au-quiet-source`, a livelier
relative of the greys, and lay it over whatever is there.

| Knob | fixed | outline | tint | inset | lift | What it is |
| --- | --- | --- | --- | --- | --- | --- |
| `--au-quiet-fixed` | 100% | 0% | 0% | 0% | 0% | the share of the brand's fixed fill in a quiet surface |
| `--au-quiet-layer` | 0% | 3% | 11% | 0% | 7% | the share of the quiet hue in the layer a surface lays over its ground |
| `--au-quiet-paper` | 0% | 0% | 0% | 0% | 100% | 100% gives a tile one can press a ground of its own, white in Light and a step up in Dark |
| `--au-quiet-line` | 0% | 34% | 15% | 17% | 20% | the share of the quiet hue in a surface's edge |
| `--au-quiet-sink` | 0% | 0% | 0% | 100% | 0% | how strongly a surface is let into its ground |
| `--au-quiet-rise` | 0% | 0% | 0% | 0% | 100% | how strongly a tile one can press is raised off its ground |
| `--au-quiet-plain` | 0% | 100% | 0% | 0% | 0% | 100% tints the icon box, because the surface under it is nearly as white as the card |

The knobs that make the ground are read in this order: `-fixed`, `-paper` (a tile
only), `-sink`, `-layer`. A knob at 100% hides those after it, so a custom scope sets
`--au-quiet-fixed: 0%` first.

| Role | What reads it |
| --- | --- |
| `--au-quiet-ground` | the surface: `bg-muted` and `bg-secondary` at rest, a neutral pill, a neutral Callout, a Disclosure in a card, a key cap, the file field's tile |
| `--au-quiet-tile` | the ground of a tile one can press: `quiet-pressable`, and `bg-muted` and `bg-secondary` at rest on a link or a button |
| `--au-quiet-edge` | the edge of both, for an element with a border of its own |
| `--au-quiet-elev`, `--au-quiet-tile-elev` | the depth without the edge, of a passive surface and of a tile |
| `--au-quiet-frame` | the edge and the depth of a passive surface as one box shadow |
| `--au-quiet-icon`, `--au-quiet-tile-icon` | the box round an icon in either: white in Light and a step up in Dark, tinted where the surface is nearly white itself |
| `--au-quiet-hue` | the hue the others mix: `--au-quiet-source`, or the third ink where no stylesheet on the page sets the slot |
| `--au-quiet-ink` | quiet text on it: 60 % of the way from the third ink to the second, the third ink under `fixed` |
| `--au-quiet-hover` | a row, a menu item or a ghost control under a pointer: a fill in every preset |
| `--au-quiet-film`, `-film-press` | the layer `quiet-pressable` lays over its ground under a pointer and while it is held |
| `--au-quiet-track` | what always needs a fill, such as a track: also `bg-secondary` behind a variant |
| `--au-quiet-band` | opaque, for what covers the page under it: the ground of the app shell |

**A class at rest and behind a variant.** `bg-muted` on an element makes it a quiet
surface: ground, edge and depth. `hover:bg-muted` is a state and paints the hover
fill alone; `hover:bg-secondary` paints the track. The bare class sets
`--au-quiet-here`, which does not inherit, so nothing inside the surface
becomes one by itself. A shadow utility on the element wins: `shadow-none` for a band
or a track that wants no edge. The parts of a table take no frame, and a surface with
a `border` keeps that one edge. A
`rounded-full` surface keeps the edge without the depth, and so does a neutral, an
open or a classification pill.

**Quiet text in it.** `text-ink-500` and `text-muted-foreground` read
`--au-quiet-ink-here` first. A quiet surface sets it to `--au-quiet-ink`, and it
inherits, so the text of a card inside the surface wears it too. A row under a pointer
(`hover:bg-muted`) does not set it: its quiet text holds 4.5:1 on a page and a card, and on
a tinted page takes `text-ink-700`.

**Tokens set on a part of a page.** The roles are worked out where a brand, a theme or a look
is named. A part that sets `--au-surface-sunken`, `--au-surface-hover` or `--au-ink-3` for
itself names one of those too, such as `data-aurora-quiet="fixed"`, or its quiet surfaces keep the
colours from outside.

**In new code** the same things have names: `quiet-surface`, `quiet-icon`, and
`quiet-pressable` for a tile that is a link or a button. The last one lays a film in
the quiet hue over its ground under a pointer and a deeper one while it is held;
under `fixed` they are the films of ink every pressable part has. With
`data-selected` or `aria-current` it wears a wash of the brand's colour and a firm
edge, 3:1 off its ground, and no film. Disabled, it has no ground and no depth. `quiet-icon`
takes the box that fits the surface or the state around it.

**Which one.** `tint` for an app whose page has a colour. `outline` for dense
screens; its line sits close to a field and a secondary button, so not beside many
of either. `inset` where the buttons are raised: what is let in holds content.
`lift` where tiles are the way through the app: the white tile with a drop reads as
something to press, so a well stays flat in it.

**What is held.** `quiet-axis.test.ts` measures every preset but `fixed` on the page,
a card, an overlay and tinted pages. A surface's fill stands 1.10:1 off its ground or
its edge 1.25:1; a tile may instead be paper no darker than the ground, with a drop.
The fill under a pointer stands 1.07:1. The first ink, the second and the quiet one
hold 4.5:1 at rest, under a pointer and on a chosen tile, whose edge stands 3:1.

```html
<html data-aurora-brand="aurora" data-aurora-quiet="tint">
```

### `plane`: what a tint lies on

| `data-aurora-plane` | What it is for |
| --- | --- |
| `page` | the default: a tint is mixed into the card's colour (`--au-tint-ground`) |
| `overlay` | a dialog, a sheet, a menu, a popover, a toast: in Dark a tint is mixed into a darker step of that ground |
| `custom` | nothing is set: the element sets the knob itself |

| Knob | page | overlay | What it is |
| --- | --- | --- | --- |
| `--au-plane-well` | 0% | 30% | how much black goes into `--au-tint-ground` in Dark; half of it goes into the fixed grounds of a balance and a chart |

The one axis the app does not choose: Aurora's overlays set it on themselves, and
an app sets it on an overlay it draws itself. A new overlay in the package gets the
attribute with its ground; `overlay-plane.test.ts` beside the overlay code holds
every file that paints `--au-surface-overlay` to it.

**Why a well.** In Dark an overlay is two steps lighter than a card, about as light
as a tint made for the card: a neutral or a success ground was hardly there. Mixed
into the overlay's own colour, a tint would be a light patch, and critical text on it
would fall to 3.9:1. Mixed into a darker ground, a tint is told apart from the overlay
in every tone (in the default tones by 1.1 to 1.3:1, as on a card; under `pop` a warning
and a success more by hue than by lightness), and its text has more contrast than on a card. The ground
is `--au-tint-ground` with black in it and not the page's own: that one carries the
brand's hue, and an amber on it turns brown, a green blue. A field goes the other way
and gets lighter: it is a thing to act on, a tint says something about what is there.
Light has one white for cards and overlays, so nothing changes there. The grounds of a balance and of a
chart (`--au-figure-*-tint`, `--au-chart-*-tint`) are fixed colours in Dark and no mix; on an overlay they take half of that black, which brings them as deep as the others.

**What is not a well.** A toast with the `tint` face is itself the tinted surface,
not something lying on one: it keeps the card's tint. A dialog that fills a phone
(`presentation="fullscreen"`) is the page: it drops the light film of its step, and on that
darker ground a well would be the ground itself. A tooltip has no tints. A card inside an overlay is part of it: its tints are the deeper ones too and stand off it less, unless it says `data-aurora-plane="page"`.

### `fields`: which way a field leaves its surface in Dark

| `data-aurora-fields` | What it is for |
| --- | --- |
| `raised` | the default: page, card, field and button are steps that each get lighter |
| `recessed` | a field is a well in its surface and the buttons lie over it; on the bare page the step is small and the edge carries the field |
| `custom` | nothing is set: the element sets the knobs itself |

| Knob | raised | recessed | What it is |
| --- | --- | --- | --- |
| `--au-fields-white` | 100% | 0% | the layer over the surface: white, or black |
| `--au-fields-layer` | 5% | 44% | how much of that layer lies there |
| `--au-fields-clip` | `border-box` | `padding-box` | where the ground ends; the edge stays off a black layer, which would dim it |

The ground is a layer and not a colour, so a field needs not know what it stands on.
In Light every field is white; `recessed` changes only what lies under its edge. On a dialog, the lightest
surface, the quiet words of a field would fall below 4.5:1 over the white layer, so
`--au-field-placeholder` is a little lighter than the third ink in Dark, and everything
quiet that is read inside a field takes it.

## 5 · The rule

Components reference role tokens only. A colour with no token is added to
the list (and to `tokens/tailwind.ts` when it needs a utility), never
inlined. Every brand the package ships passes the contrast contract in
Light and Dark; a new pair that matters is added to `brand/contract.ts`. The
contract measures the field edge at full strength (`--au-field-edge-strong`):
that is what a brand fills, and how much of it shows is the app's choice.
Today's palette (the default brand, which the first app's brand reproduces)
misses two pairs on the page ground, `PALETTE_GAPS` in `brand/contract.ts`:
warn text on the Light wash (4.42:1) and the strong field edge on the Dark
wash (2.98:1). Fixing them moves the reference app's pixels, so they wait for the
owner; the list only shrinks. Until then a field or a warn text on the page
ground of the default brand sits on a card.
