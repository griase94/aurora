# An app can say where the bottom bar ends and the rail begins

- `AppShell` has `railFrom`: `"sm"` (default, a 40rem shell, as before), `"md"` (48rem), or a length in rem or px between the two (a longer one counts as `"md"`). The whole phone form moves with it, for every `navigation`: the bottom bar with its `action`, the menu button of the drawer, `titleInBar="phone"`, a line with `data-takes-bar`, `ListHead` with `pinAt="bar"`, `frame="sheet"` as `blend`, the search as an icon (unless `commandFieldFrom` is a length) and the insets. The page's gutter goes by the page's own width, as before. A page frame of your own with a wider gutter than 1rem below 48rem sets `--au-page-pad` to it, or a `ListHead` with `pinAt="bar"` leaves a strip of the bar in sight at each side.
- An app that sets `container-name` on the shell itself, with or without `railFrom`, names `app-shell` and `app-shell-sm` (with `md`: `app-shell-md`) in it: the shell's own rules ask for both. Find: `grep -rnE "container(-name)?:.*app-shell|@container(-size|-normal)?/app-shell" src`; a Tailwind class such as `@container/app-shell` on the shell sets the name as well. Rules of the app that only ask (`@container app-shell (…)`, `@md/app-shell:`) stay as they are.
- Otherwise nothing to do on upgrade. An app that wants the bottom bar on a small tablet held upright sets `railFrom="md"`. A length takes effect once the shell has measured itself; the two names are right on the first paint.
- With `railFrom` set, look at what the app itself decides at 40rem. Find: `grep -rnE "app-shell \(|40rem|640px|\bsm:|page-pad|navMode\(|NAV_WIDTH|NAV_THRESHOLD" src`. A call of `navMode` without `railFrom` keeps the step at 40rem, and so does code that compares with `NAV_WIDTHS.rail` or `NAV_THRESHOLDS.rail`.
- `SelectionBar`'s dock asks the window: from 40rem it is a card, and stands above the bottom bar. Shells in one another take the same name, `sm` or `md`, and no length: a container query finds the nearest shell with the name it asks for, and with a length the name goes by each shell's own width.
- `navMode` takes `railFrom` too, and `NAV_WIDTHS` and `NAV_WIDTH_PX` have `railMd`.

```json aurora-entry
{
  "changes": [
    {
      "components": ["app-shell"],
      "look": "same",
      "why": "Two kinds of shell look different: one that sets the new railFrom, and one whose container-name the app sets itself without app-shell-sm, because the rules on either side of 40rem ask the shell by that second name."
    },
    {
      "components": ["nav"],
      "look": "same",
      "why": "The navigation model takes railFrom and names 48rem; without it every width gives the same form."
    },
    {
      "components": ["list-toolbar"],
      "look": "same",
      "why": "The list head asks again for the bar's place when the shell's phone form ends elsewhere."
    }
  ],
  "do": [
    {
      "find": "container(-name)?\\s*[:=](?![^;{}]*app-shell-(sm|md))[^;{}]*\\bapp-shell\\b(?!-)|@container(-size|-normal)?/app-shell\\b(?!-)",
      "what": "If this names the AppShell's own element, name both app-shell and app-shell-sm there (app-shell-md with railFrom=\"md\"); in a Tailwind class [container-name:app-shell_app-shell-sm]."
    }
  ]
}
```
