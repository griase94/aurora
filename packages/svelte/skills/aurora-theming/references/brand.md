# A brand

A brand is a value for each slot of the brand contract, on the element that carries
`data-aurora-brand="<id>"` (an older app has `data-theme` there; it is still read). The
default brand fills every slot, so a brand names only the slots it changes. Everything a
component reads is derived from those slots, in Light and Dark.

## What a brand may set

The slots, and only the slots. This lists them for the installed version:

```sh
node -p 'Object.entries(require("./node_modules/@aurora/tokens/dist/custom-properties.json").names).filter(([, v]) => v.source === "brands/default.css").map(([k]) => k).join("\n")'
```

- **Its own colours:** the identity colour and the primary fill and text, the inks, the
  surfaces, the hue of the quiet ones (`--au-quiet-source`), the edges (for fields the strong ones, `--au-field-edge-strong` and its hover
  and read-only steps), the focus ring, the shadows.
- **Its shape and type:** the radii (`--au-radius` and its steps) and `--au-font-sans`.
- **Not the status tones.** Critical, warning, info and success mean the same in every
  brand; a brand cannot repaint them. Which set they come from is the app's choice on the
  `tones` axis ([look-axes.md](look-axes.md)).
- **Not a role.** A name the command does not print is a role or a knob. A brand that sets
  a role (`--au-field-edge` instead of `--au-field-edge-strong`) pins it: the look axes and
  `prefers-contrast: more` stop reaching it on that element.
- **Not an old name.** `node_modules/@aurora/tokens/dist/deprecated.json` maps each old name
  to its successor; reading one still works, setting one does not reach the components. A
  brand that still sets the old field-edge names runs
  `pnpm exec aurora-codemods --rule field-edge-slots --write src`.

## Three ways to make one

**From two colours**: the way to a new colour, for the app's own brand in a build script
and for a tenant at runtime. `createBrand` fills every slot from the seeds and solves the
contrast contract in Light and Dark.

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
brand.css; // one rule: [data-aurora-brand="kranich"] { … }, Light and Dark
brand.values; // its value for every slot, as data
brand.diagnostics; // what the contrast solver moved, and why
```

Deliver it without inline script: `brandStyleTag(brand, { nonce })` in the head, or serve
`brand.css` under `brandStylesheetPath(brand)` and link it. Put `brandAttributes(brand)` on
the root, or hand the brand to `AuroraRoot`. `applyBrand(element, brand, mode)` previews a
brand on one element, for a settings screen. `createBrand`'s input is checked first: a wrong
field throws a sentence that names it.

**From data**, when the app holds exact values (a designer's palette): keep them as one
object, slot name without the dashes to `{ light, dark }`. `renderBrandCss({ id, values })`
from `@aurora/tokens/generate` writes the stylesheet in a build script, and a test of the
app checks the same object (below).

**By hand**, for shape and type: custom properties only, in Aurora's token layer.

```css
@layer aurora.tokens {
  [data-aurora-brand="kranich"] {
    --au-radius: 0.375rem;
    --au-font-sans: "Source Sans 3", system-ui, sans-serif;
  }
}
```

A colour is not changed by hand. The primary alone is a family of slots (the command above
prints them: the fill, the text, the colour on it, its partner, the sources of its tints,
the active pill, the gradients, the button's depth), balanced against each other in both
modes. A brand that sets three of them is half the old colour and fails the contract. A new
colour goes through `createBrand`; exact values go through data.

## The contrast check

A brand is done when it passes the contract in Light and Dark.

- `createBrand` solves for it: a pale seed deepens in Light, a dark one lifts in Dark, and
  each move is a line in `brand.diagnostics`. A pair it cannot fix is a diagnostic of level
  `error`: show it to the person who chose the colours; never ship over it.
- A brand from data has no solver; a test of the app is its check:

  ```ts
  import { checkContrast, isPaletteGap } from "@aurora/tokens/brand";

  const failing = checkContrast(values).filter(
    (r) => !r.pass && !isPaletteGap(r),
  );
  expect(failing).toEqual([]);
  ```

  `isPaletteGap` names the pairs the default palette itself misses today. A brand that
  leaves those slots alone inherits them, and they are the library's to close, so the test
  holds the brand against everything else. Each failing entry names its two slots, the
  mode and the measured ratio. One with a `film` was measured on a menu
  (`au-elev-3-surface`) or a dialog (`au-elev-4-surface`), which lay a white step on the
  overlay surface in Dark: darken the overlay there or lower that step. The status pairs are
  walked under the default preset of the `tones` axis. An app that offers `pop` passes both,
  `checkContrast(values, { tones: ["classic", "pop"] })`; `tones` on an entry says which one,
  where it is not the default. `createBrand` solves and measures both either way.

- A colour slot set by hand is restated in that object and held by the same test.
- The contract measures the field edge at full strength (the `-strong` slots). How much of
  it shows is the app's choice on the `edges` axis ([look-axes.md](look-axes.md)).

## Modes

A colour that differs by mode is written once, `light-dark(<light>, <dark>)`; Dark keeps its
own values, nothing is inverted. A brand made by `createBrand` is served without a build, so
it writes plain values and a Dark block instead. The mode switches on the element that
carries the brand: nothing for Light, `data-aurora-mode="dark"` (or the class `dark`) for
Dark, `data-aurora-mode="system"` for the operating system's. A scope inside another scope
restates its mode: without a switch of its own it is Light, on a Dark page too.
