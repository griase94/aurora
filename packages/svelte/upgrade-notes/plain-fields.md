# Plain fields: the compact scope, the Combobox in a Field, a footer without a line

- Smart fields read `data-aurora-density="compact"`, the attribute every density scope sets. A
  `data-density="compact"` on a form no longer tightens them; smart fields inside an existing
  compact scope get tighter.
  - Find: `grep -rnE "data-density|data-aurora-density|density=" src`.
  - Decide per form: rename the attribute to keep the tight fields; it also moves the other
    density tokens (control heights, rows).
- `Combobox` inside a `Field.Root` takes the Field's id, name, error, `disabled`, `required` and
  `readonly`: a native submit stops while nothing is chosen, and a read-only one does not open.
  In any form a reset brings its initial value back (without `onValueChange`), and a pick
  dispatches a bubbling `input` and `change`.
  - Find: `grep -rn "<Combobox" src`.
  - Do: remove wiring that did this by hand, hidden inputs beside one with a `name` included. A
    test that pressed Enter right after opening to clear the choice moves to the option first.
- A footer that wears `STICKY_FOOTER` loses its line and shadow and gets a fade. It sets
  `--au-pinned-fill` (the page background) on itself.
  - Find: `grep -rn "STICKY_FOOTER" src`.
  - Do: a footer on another surface (`bg-card`) sets `--au-pinned-fill: var(--card)` in its own
    `style`.
- `FormFooter`'s `nonFieldError` box has the surface radius and 13 px text. SignCaption's dot is
  inside the `<b>`, so a style that placed it by `-left-3` is stale.
  - Check: a form with a server error, a form in a compact scope.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "smart-field"
      ],
      "look": "changed",
      "was": "`data-density=\"compact\"` tightened a smart field; `data-aurora-density=\"compact\"` did not.",
      "now": "`data-aurora-density=\"compact\"` tightens it; `data-density` does nothing.",
      "keep": {
        "css": [
          ":where([data-aurora-density=\"compact\"]) .smart-shell { --smart-pad-x: min(0.75rem, 12px); --smart-gap: min(0.5em, 8px); }",
          ":where([data-aurora-density=\"compact\"]) .smart-shell[data-size=\"hero\"] { --smart-gap: min(0.5em, 10.5px); }",
          ":where([data-density=\"compact\"]) .smart-shell { --smart-pad-x: min(0.625rem, 10px); --smart-gap: min(0.375em, 6px); }",
          ":where([data-density=\"compact\"]) .smart-shell[data-size=\"hero\"] { --smart-gap: min(0.375em, 7.875px); }"
        ]
      },
      "design": [
        "fields"
      ]
    },
    {
      "components": [
        "field"
      ],
      "look": "changed",
      "was": "An invalid Input, Textarea or Combobox in a Field showed an alert icon in its edge and a second one before the message.",
      "now": "The icon stands in the control only.",
      "keep": {
        "css": [
          "[data-slot=\"field\"]:has(> :is([data-slot=\"input\"]:not([data-pending]), [data-slot=\"textarea\"])[data-invalid], > [data-slot=\"combobox-trigger\"][aria-invalid=\"true\"], > * > :is([data-slot=\"input\"]:not([data-pending]), [data-slot=\"textarea\"])[data-invalid], > * > [data-slot=\"combobox-trigger\"][aria-invalid=\"true\"]) > [data-slot=\"field-line\"] [data-slot=\"field-error-icon\"] { display: block; }"
        ]
      },
      "design": [
        "fields"
      ]
    },
    {
      "components": [
        "field-class",
        "select",
        "combobox"
      ],
      "look": "changed",
      "was": "The alert icon inside an invalid field was 14 px.",
      "now": "It is 16 px.",
      "keep": {
        "manual": "Add the class `aria-invalid:bg-size-[0.875rem]` to each Select, Combobox and field of your own that wears `FIELD_CLASS`."
      },
      "design": [
        "fields"
      ]
    },
    {
      "components": [
        "combobox"
      ],
      "look": "changed",
      "was": "The open trigger kept its resting edge, and trigger, search field and options kept their height in a compact scope.",
      "now": "The open trigger holds the hover edge, and all three follow the density scope.",
      "keep": {
        "css": [
          "[data-slot=\"combobox-trigger\"][data-state=\"open\"]:not(:hover) { --au-field-edge-hover: var(--au-field-edge); }",
          "@media (pointer: fine) { [data-aurora-density=\"compact\"] [data-control-scope=\"row\"] [data-slot=\"combobox-trigger\"], [data-aurora-density=\"compact\"][data-control-scope=\"row\"] [data-slot=\"combobox-trigger\"] { --au-control-h-md: calc(1lh + 1rem + 2px); } }",
          "[data-slot=\"combobox-content\"] input[role=\"combobox\"] { --au-control-h-md: 2.75rem; }",
          "[data-slot=\"combobox-item\"] { --au-option-h: 2.25rem; }",
          "@media (any-pointer: coarse) { [data-slot=\"combobox-item\"] { --au-option-h: 2.75rem; } }"
        ]
      },
      "design": [
        "fields"
      ]
    },
    {
      "components": [
        "combobox"
      ],
      "look": "changed",
      "was": "The list opened with a focus ring on its first option, also when another one was chosen.",
      "now": "It opens at the chosen option; the ring comes with the first arrow key.",
      "keep": {
        "none": "defect",
        "why": "Two focus rings showed at once, and the list did not open at the choice."
      },
      "design": [
        "fields"
      ]
    },
    {
      "components": [
        "hero-field"
      ],
      "look": "changed",
      "was": "A disabled hero field had a lighter ground in Dark, and the dot of the sign caption hung left of the sentence.",
      "now": "The disabled ground is every field's, and the dot stands before the word it colours.",
      "keep": {
        "css": [
          "[data-hero-shell] { --au-field-disabled-ground: var(--au-surface-sunken); }",
          "[data-slot=\"sign-caption\"] { position: relative; }",
          "[data-slot=\"sign-caption\"] b > span { position: absolute; top: 5px; left: -0.75rem; }"
        ]
      },
      "design": [
        "fields"
      ]
    },
    {
      "components": [
        "hero-field"
      ],
      "look": "changed",
      "was": "The alert icon of an invalid hero field was 14 px.",
      "now": "It is 16 px.",
      "keep": {
        "manual": "Put the class `[&_[data-slot=hero-invalid-icon]]:size-3.5` on an element around the field."
      },
      "design": [
        "fields"
      ]
    },
    {
      "components": [
        "copy-field"
      ],
      "look": "changed",
      "was": "The chip was 44 px high in every scope, and a disabled one had a lighter ground in Dark.",
      "now": "It takes the control height of its scope, a long value wraps, and the disabled ground is every field's.",
      "keep": {
        "css": [
          "button:has([data-slot=\"copy-field-copied\"]) { --au-control-h-md: 2.75rem; --au-field-disabled-ground: var(--au-surface-sunken); }"
        ]
      },
      "design": [
        "fields"
      ]
    },
    {
      "components": [
        "FormFooter"
      ],
      "look": "changed",
      "was": "A sticky footer drew a line and a shadow while the form ran under it.",
      "now": "The form fades into it, without line or shadow.",
      "keep": {
        "css": [
          "[class*=\"--au-pinned-fill:var(--background)\"] { --au-pinned-fade-shown: 0; border-top: 1px solid transparent; transition: border-color var(--dur-fast) ease-out; }",
          "[class*=\"--au-pinned-fill:var(--background)\"][data-scrolled] { border-top-color: var(--au-edge-hairline); }",
          "[class*=\"--au-pinned-fill:var(--background)\"]::after { content: \"\"; position: absolute; inset: -1px 0 0; z-index: -1; pointer-events: none; box-shadow: var(--au-elev-3); opacity: 0; transition: opacity var(--dur-fast) ease-out; }",
          "[class*=\"--au-pinned-fill:var(--background)\"][data-scrolled]::after { opacity: 1; }"
        ]
      },
      "design": [
        "forms",
        "elevation"
      ]
    },
    {
      "components": [
        "FormFooter"
      ],
      "look": "changed",
      "was": "The box of a form's own error had the control corner.",
      "now": "It has the surface corner.",
      "keep": {
        "css": [
          "[data-testid=\"form-footer\"] > [role=\"alert\"] { --au-radius-surface: var(--au-radius-control); }"
        ]
      },
      "design": [
        "forms"
      ]
    },
    {
      "components": [
        "FormFooter"
      ],
      "look": "changed",
      "was": "The box of a form's own error had 14 px text.",
      "now": "It has 13 px text.",
      "keep": {
        "manual": "Put the class `[&_[data-testid=form-footer]>[role=alert]]:text-sm` on the form."
      },
      "design": [
        "forms",
        "type"
      ]
    },
    {
      "components": [
        "select",
        "input",
        "textarea"
      ],
      "look": "changed",
      "was": "The chevron of a Select narrowed by `--au-field-width` stood outside it and on the wrong side in right-to-left text, and hover took the red edge from a field the browser had marked invalid.",
      "now": "The chevron stays inside at the inline end, and the red edge holds.",
      "keep": {
        "none": "defect",
        "why": "The chevron left its field and an error lost its mark under the pointer."
      },
      "design": [
        "fields"
      ]
    }
  ]
}
```
