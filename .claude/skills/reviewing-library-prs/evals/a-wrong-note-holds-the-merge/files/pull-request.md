# CountBadge: a quieter plus sign

Label: `aurora:patch`

## Why

In a row of badges the plus of "99+" read like a fourth digit.

## What

`CountBadge` draws a trailing plus smaller and lighter. The number, the size of the badge and its colours stay.

## Changelog

CountBadge draws the plus sign of "99+" smaller.

Visible in apps: improvement

Codemods: none

## Tests

- `pnpm verify --browser`: exit 0
- Looked at on 390, 744, 1024, 1440 and 3440 px, in Light and Dark.

## Not checked by CI

Nothing.
