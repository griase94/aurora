# An app can say where the bottom bar ends and the rail begins

- `AppShell` has `railFrom`: `"sm"` (default, a 40rem shell, as before), `"md"` (48rem), or a length in rem or px between the two (a longer one counts as `"md"`). The whole phone form moves with it, for every `navigation`: the bottom bar with its `action`, the menu button of the drawer, `titleInBar="phone"`, a line with `data-takes-bar`, `ListHead` with `pinAt="bar"`, `frame="sheet"` as `blend`, the search as an icon, the page gutter and the insets.
- Nothing to do on upgrade. An app that wants the bottom bar on a small tablet held upright sets `railFrom="md"`. A length takes effect once the shell has measured itself; the two names are right on the first paint.
- With `railFrom` set, look at what the app itself decides at 40rem. A page frame of the app's own that pads itself with `--page-pad` still goes by the window; `PageShell` follows the shell. Find: `grep -rnE "app-shell \(|40rem|640px|\bsm:|page-pad" src`.
- `SelectionBar`'s dock asks the window: from 40rem it is a card, and stands above the bottom bar. Shells in one another take the same name, `sm` or `md`, and no length: a container query finds the nearest shell with the name it asks for, and with a length the name goes by each shell's own width.
- `navMode` takes `railFrom` too, and `NAV_WIDTHS` and `NAV_WIDTH_PX` have `railMd`.

```json aurora-entry
{
  "changes": [
    {
      "components": ["app-shell"],
      "look": "same",
      "why": "Only a shell that sets the new railFrom looks different; the rules on either side of 40rem ask the shell by a second container name."
    },
    {
      "components": ["nav"],
      "look": "same",
      "why": "The navigation model takes railFrom and names 48rem; without it every width gives the same form."
    },
    {
      "components": ["_shared"],
      "look": "same",
      "why": "The page gutter reads a value that only a shell in its phone form sets, where it is a phone's already."
    },
    {
      "components": ["list-toolbar"],
      "look": "same",
      "why": "The list head asks again for the bar's place when the shell's phone form ends elsewhere."
    }
  ]
}
```
