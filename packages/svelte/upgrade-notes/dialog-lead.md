# A dialog's or sheet's header can carry an icon tile, and a grabber can stay without closing

- `Dialog.Header`, `Sheet.Header` and `BottomSheet` take `icon` (a component reference) with
  `tone`, or `leading` for a part of your own. The header draws a 40px tile beside the title and
  the description, on one line with the title and the X. Without them nothing changes.
- `dragToDismiss="resist"` on `Dialog.Content` and `Sheet.Content`: the grabber stays, a pull gives
  way by less than 24px and springs back, and nothing closes. `true` and `false` do what they did.
- Find: `grep -rlE "(Dialog|Sheet)\.?Header|<BottomSheet" src | xargs grep -nE "(size|h)-(8|9|10|11)|[Gg]rabber"`.
- Do: hand a tile you drew yourself to `icon`, with `tone` or with `--au-overlay-head-tile` and
  `--au-overlay-head-tile-ink` for a colour of your own, and take out the drawn one. Take out a grabber you
  drew yourself; use `dragToDismiss="resist"` where the surface should show one.
- Check: one such dialog at 390px and in a low window, the X on the title's line.

```json aurora-entry
{
  "changes": [
    {
      "components": ["dialog", "sheet", "bottom-sheet", "overlay"],
      "look": "same",
      "why": "The icon tile and the grabber that gives way are new and appear only where a header or a surface asks for them; a header without them renders as before."
    }
  ]
}
```
