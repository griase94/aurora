# Tabs line up with the title above them and are as tall as a control

- The first label of an `underline` strip stands on its column's edge: the first tab reaches 8 px outside it. Every strip is 44 px tall on a desktop too, 40 px before.
- The hairline is the `line` prop: on for `underline`, off for `soft`. `class="border-b-0"` still switches it off; `line={false}` says it.
- `soft` is a third look, and `tabsVariant` on `AuroraRoot` or `provideAurora` picks `underline` or `soft` for a whole app. Nothing changes for an app that names neither.
- Find: `grep -rn "<Tabs" src`.
- Decide/Do: remove a negative start margin or an offset the app added to line a strip up with its title. A strip in a parent that clips needs 8 px of padding at its start, 14 px with `soft`. A strip in a toolbar takes the row's height from `CONTROL_ROW_SCOPE`.
- Check: a page with tabs under its title, a card with tabs, and a phone where the strip scrolls.
