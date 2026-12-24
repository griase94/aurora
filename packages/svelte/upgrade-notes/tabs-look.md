# Tabs line up with the title above them and are as tall as a control

- The first label of an `underline` strip stands on its column's edge: the first tab reaches 8 px outside it. Every strip is 44 px tall on a desktop too, 40 px before.
- The hairline is the `line` prop: on for `underline`, off for `soft`. `class="border-b-0"` still switches it off; `line={false}` says it.
- `soft` is a third look, and `tabsVariant` on `AuroraRoot` or `provideAurora` picks `underline` or `soft` for a whole app. Nothing changes for an app that names neither.
- Find: `grep -rn "<Tabs" src`.
- Decide/Do: remove a negative start margin or an offset the app added to line a strip up with its title. A strip in a parent that clips needs 8 px of padding at its start, 14 px with `soft`. A strip in a toolbar takes the row's height from `CONTROL_ROW_SCOPE`.
- Check: a page with tabs under its title, a card with tabs, and a phone where the strip scrolls.

```json aurora-entry
{
  "changes": [
    {
      "components": ["tabs", "list-query"],
      "look": "changed",
      "was": "The tabs of an `underline` strip were 40 px high from `md` with a mouse, an inactive one showed no line under the pointer, the rule moved in 150 ms, and the hairline was a lighter one.",
      "now": "A tab is as tall as a control, shows a hairline under the pointer, the rule takes 240 ms, and the hairline is the kit's.",
      "keep": {
        "css": [
          "[data-slot=\"tabs\"][data-variant=\"underline\"] { --au-edge-hairline: color-mix(in oklab, var(--au-edge) 60%, transparent); }",
          "[data-slot=\"tabs\"][data-variant=\"underline\"] [role=\"tab\"] { --au-control-h-md: 2.75rem; --au-edge-hairline: transparent; }",
          "@media (min-width: 48rem) { [data-slot=\"tabs\"][data-variant=\"underline\"] [role=\"tab\"] { --au-control-h-md: 2.5rem; } }",
          "@media (pointer: coarse) { [data-slot=\"tabs\"][data-variant=\"underline\"] [role=\"tab\"] { --au-control-h-md: 2.75rem; } }",
          "[data-slot=\"tabs\"][data-variant=\"underline\"] [data-slot=\"tab-indicator\"] { --dur-base: var(--dur-fast); --ease-out-expo: var(--ease-out); }"
        ]
      },
      "design": ["navigation"]
    },
    {
      "components": ["tabs", "list-query"],
      "look": "changed",
      "was": "The first label of an `underline` strip stood 12 px inside its column, a tab had 12 px of padding and no least width on touch, the rule stood on the hairline and was 4 px wider than its label on each side, and a press filled nothing.",
      "now": "The first label stands on the column's edge, the padding is 8 px, a tab is at least 44 px wide on touch, the rule covers the hairline and is as wide as its label, and a press fills the tab.",
      "keep": {
        "manual": "Give each underline Tabs `class=\"[&>div]:ms-0 [&>div]:mb-0 [&_[role=tab]]:px-3 pointer-coarse:[&_[role=tab]]:min-w-0 [&_[role=tab]]:active:bg-transparent max-sm:[&_[role=tablist]]:gap-1\"`; around ViewTabs, and around the QueryRow or ListHead that shows one, put an element with `class=\"[&_[data-slot=tabs]>div]:ms-0 [&_[role=tab]]:px-3 pointer-coarse:[&_[role=tab]]:min-w-0 [&_[role=tab]]:active:bg-transparent max-sm:[&_[role=tablist]]:gap-1\"`.",
        "find": "\\b(Tabs|ViewTabs|QueryRow|ListHead)\\b"
      },
      "design": ["navigation", "layout"]
    },
    {
      "components": ["tabs"],
      "look": "changed",
      "was": "A `segmented` track was 40 px high with a mouse, its tabs did not move on a press, and its chip moved in 150 ms.",
      "now": "The track is as tall as a control, a tab presses, and the chip takes 240 ms.",
      "keep": {
        "css": [
          "[data-slot=\"tabs\"][data-variant=\"segmented\"] { --au-control-h-md: 2.75rem; }",
          "@media (pointer: fine) { [data-slot=\"tabs\"][data-variant=\"segmented\"] { --au-control-h-md: 2.5rem; } }",
          "[data-slot=\"tabs\"][data-variant=\"segmented\"] [role=\"tab\"] { --press-scale: 1; }",
          "[data-slot=\"tabs\"][data-variant=\"segmented\"] [data-slot=\"segment-indicator\"] { --dur-base: var(--dur-fast); --ease-out-expo: var(--ease-out); }"
        ]
      },
      "design": ["navigation"]
    },
    {
      "components": ["tabs"],
      "look": "changed",
      "was": "The tabs of a `segmented` track had 16 px of padding from `sm`.",
      "now": "They have 8 px.",
      "keep": {
        "manual": "Give each segmented Tabs `class=\"sm:[&_[role=tab]]:px-4\"`.",
        "find": "\\btabsVariant\\b|\\bTabs\\s+as\\b|^(?=[\\s\\S]*\\bTabs\\b)[\\s\\S]*?(\\b(segmented|pill)\\b|\\{\\s*variant\\s*\\}|<[^<>]*?\\bTabs\\b(?:(?!/>|</)[\\s\\S])*?(\\{\\s*\\.\\.\\.|\\bvariant\\s*=\\s*[\"']?\\{(?!\\s*[\"']underline[\"']\\s*\\})))"
      },
      "design": ["navigation"]
    }
  ]
}
```
