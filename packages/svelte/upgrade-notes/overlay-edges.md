# A long dialog scrolls right up to its header and footer

- `Dialog.Body` holds the gap to the footer in its own padding, `Dialog.Header` the 16px below
  it, so content is no longer cut off short of their lines. At rest the content does not
  move; the title of a `fullscreen` dialog stands about 6px higher.
- Find: `grep -rnE "Dialog\.?(Body|Header)" src`, and look for a class on it, also on a later line.
- Do: only where that class sets a bottom padding or margin (`pb-0`, `py-2`, `mb-0`). It
  replaces the 16px: add 16px to a bottom padding, or drop the class.
- The X sits on the title's line everywhere: 4px lower and 4px further in on a Sheet (from the
  top 20px lower), 5 to 9px higher in a dialog on a short screen.
- On a phone whose status bar lies over the page, the X of a `fullscreen` dialog and the title
  and X of a Sheet from the side keep clear of it. Drop an `env(safe-area-inset-top)` of the
  app's own there, and a `p-0` on such a Sheet, which would undo it.
- Check: open the longest form in a dialog, scroll it, and look at both lines.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "dialog"
      ],
      "look": "changed",
      "was": "The body of a dialog ended 16px above the footer, the line under the header stood right under its text, and the X kept its corner on a short screen and in a fullscreen dialog.",
      "now": "The body scrolls right up to both lines, the header line spans the dialog, and the X and a fullscreen title share one line.",
      "keep": {
        "css": [
          "[data-slot=\"dialog-content\"][data-slot][data-slot][data-slot][data-slot] { --_dialog-end: 0px; }",
          "[data-slot=\"dialog-content\"][data-slot][data-slot][data-slot] [data-slot=\"dialog-header\"]::after { inset-inline: 0; }",
          "[data-slot=\"dialog-content\"][data-slot][data-slot][data-slot]:not([data-short]) [data-slot=\"dialog-header\"]::after { inset-block-end: calc(1rem - 1px); }",
          "[data-slot=\"dialog-content\"][data-slot][data-slot][data-slot][data-presentation=\"fullscreen\"] [data-slot=\"dialog-header\"] { justify-content: center; padding-block-start: 0; }",
          "[data-slot=\"dialog-content\"][data-slot][data-slot][data-slot][data-short][data-presentation=\"fullscreen\"] [data-slot=\"dialog-header\"] { min-height: calc(3.5rem - var(--_dialog-top)); }",
          "[data-slot=\"dialog-content\"][data-slot][data-slot][data-slot] [data-slot=\"dialog-close-anchor\"] { translate: none; }",
          "[data-slot=\"dialog-content\"][data-slot][data-slot][data-slot][data-presentation=\"fullscreen\"] [data-slot=\"dialog-close-anchor\"] { translate: 0 calc(var(--_dialog-top) - 0.75rem); }"
        ]
      },
      "design": [
        "overlays"
      ]
    },
    {
      "components": [
        "sheet",
        "bottom-sheet"
      ],
      "look": "changed",
      "was": "The X of a sheet stood 4px higher and 4px nearer to the side edge, in a sheet from the top 20px higher.",
      "now": "The X stands on the title's line and on the content's edge.",
      "keep": {
        "css": [
          "[data-slot=\"sheet-content\"][data-slot][data-slot] [data-slot=\"sheet-close-anchor\"] { inset-block-start: var(--_sheet-top); inset-inline: 0; }",
          "[data-slot=\"sheet-content\"][data-slot][data-slot][data-side=\"top\"] [data-slot=\"sheet-close-anchor\"] { inset-block-start: calc(var(--_sheet-top) - 1rem); }",
          "[data-slot=\"sheet-content\"] > .h-13[aria-hidden=\"true\"] { margin-block-end: -0.25rem; }"
        ]
      },
      "design": [
        "overlays"
      ]
    },
    {
      "components": [
        "dialog",
        "sheet"
      ],
      "look": "changed",
      "was": "Where the phone's status bar lies over the page, it covered the X of a fullscreen dialog and the title and X of a sheet from the side.",
      "now": "They keep clear of the status bar.",
      "keep": {
        "none": "defect",
        "why": "The status bar covered the title and the way out."
      },
      "design": [
        "overlays"
      ]
    }
  ]
}
```
