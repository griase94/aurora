<!-- GENERATED from the token list by `pnpm tokens:gen`. Do not edit. -->

# Aurora's tokens: notes for agents

Find what you need by purpose here instead of searching the stylesheets: they
also carry old names that a later release removes.

- A status message, a card, a button: use the component (`@aurora/svelte`)
  before you style one with tokens.
- In markup use the utility class. In a `<style>` block read the token:
  `color: var(--au-ink-3)`.
- Current colour tokens start with `--au-`. A name without it, such as
  `--muted-foreground` or `--sev-warn-tint`, is an old one:
  `dist/deprecated.json` names its successor. The utility classes below and
  the `--text-*` type roles have no prefix and are current.
- The names in `dist/product.css` (and their utilities, such as
  `bg-sphere-*`) are deprecated without a successor: not for new code.
- Never write a hex value, and never invent a name: a colour, shadow, radius
  or text size that is not in `dist/custom-properties.json` does nothing,
  without an error. Durations, easings, spacing and icon sizes (`--dur-*`,
  `--ease-*`, `--space-*`, `--icon-*`) come from `@aurora/svelte`: see its
  `dist/styles/motion.css` and `dist/styles/foundations.css`.

## You want

| You want                                           | Class                            | Token                   |
| -------------------------------------------------- | -------------------------------- | ----------------------- |
| page background                                    | `bg-background`                  | `--au-surface`          |
| card or panel background                           | `bg-card`                        | `--au-surface-raised`   |
| a quiet, sunken area                               | `bg-secondary`                   | `--au-surface-sunken`   |
| hovered row                                        | `bg-accent`                      | `--au-surface-hover`    |
| main text                                          | `text-foreground`                | `--au-ink-1`            |
| secondary text, labels, body text beside a heading | `text-ink-700`                   | `--au-ink-2`            |
| muted, quiet text: captions, hints, meta lines     | `text-ink-500`                   | `--au-ink-3`            |
| border, divider                                    | `border-border`                  | `--au-edge`             |
| link or brand-coloured text                        | `text-primary-text`              | `--au-primary-text`     |
| brand fill                                         | `bg-primary`                     | `--au-primary-fill`     |
| error, danger: background                          | `bg-severity-critical-tint`      | `--au-critical-tint`    |
| error, danger: text on that background             | `text-severity-critical-on-tint` | `--au-critical-on-tint` |
| error text on a card or page                       | `text-severity-critical-text`    | `--au-critical-text`    |
| warning: background                                | `bg-severity-warn-tint`          | `--au-warn-tint`        |
| warning: text on that background                   | `text-severity-warn-on-tint`     | `--au-warn-on-tint`     |
| success: background                                | `bg-severity-success-tint`       | `--au-success-tint`     |
| success: text on that background                   | `text-severity-success-on-tint`  | `--au-success-on-tint`  |
| info: background                                   | `bg-severity-info-tint`          | `--au-info-tint`        |
| info: text on that background                      | `text-severity-info-on-tint`     | `--au-info-on-tint`     |

## Text sizes

One class sets size, line height and tracking. In CSS:
`font-size: var(--text-meta); line-height: var(--text-meta--line-height)`.

| Class            | Size                                  | For                                   |
| ---------------- | ------------------------------------- | ------------------------------------- |
| `text-micro`     | `0.6875rem`                           | counters, badges, chart ticks         |
| `text-meta`      | `0.75rem`                             | row meta, captions, helper text       |
| `text-body`      | `0.8125rem`                           | dense UI text, rows, table cells      |
| `text-lead`      | `0.9375rem`                           | running text, row titles, card intros |
| `text-title-s`   | `1.125rem`                            | card and section titles               |
| `text-title`     | `1.3125rem`                           | page section heads                    |
| `text-display`   | `1.5rem`                              | page titles                           |
| `text-figure-s`  | `1.875rem`                            | KPI figures                           |
| `text-figure`    | `2.25rem`                             | the amount of a detail page           |
| `text-figure-xl` | `clamp(2.5rem, 1.9rem + 2.5vw, 3rem)` | the one hero figure of a screen       |

## Something else

In the core and brand sheets every token stands below one line that says what it is for:

```sh
grep -i -A1 "scrim" node_modules/@aurora/tokens/dist/{core,brands/default}.css
```
