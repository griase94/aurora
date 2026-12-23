# A pinned bar on a page with a gradient takes the gradient

- `--au-pinned-fill` may be a gradient. It is laid out on the window, so a `chrome-pinned` bar and its fade show the part of the page they cover. A colour looks as before. On a phone and on an iPad a bar that does not pin to the window's edge names its distance in `--au-pinned-offset`, and one beside a rail the rail's width in `--au-pinned-offset-x`.
- A fill set on a page no longer reaches the column head of `EntityList`: it lies on the list's card and keeps the card's colour. Set it on the head to change it.
- A bar's fade stands down by itself while a head marked `data-pinned-under` is stuck right under it.
- Find: `grep -rnE "au-pinned-(fill|fade-shown)|chrome-pinned|pinned-fade" src`.
- Do: an app that laid an element of its own behind a bar to match the page's gradient removes it and sets `--au-pinned-fill: var(--au-shell-ground)`, or whatever gradient the page paints. Rules that set `--au-pinned-fade-shown: 0` for a head of the app's own go too, once the head carries `data-pinned-under`.
- The box of a fade, `::after` of `pinned-fade-below` and `::before` of `pinned-fade-above`, now spans the bar as well. Its colour still shows only beside the bar. A rule that gives that box a radius or an inset of its own has to be looked at.
- Check: a scrolled list on the gradient page in Light and Dark, on a phone and in a very wide window.

```json aurora-entry
{
  "changes": [
    {
      "components": ["styles", "app-shell"],
      "look": "changed",
      "was": "On a page with a gradient a pinned bar and its fade showed as a stripe, and on a phone a form footer stood off the frame's bottom bar where that bar has a colour of its own.",
      "now": "A bar can take the page's gradient and shows the part it covers; the form footer has the colour of the bar it rests on. A bar with a flat colour looks as before.",
      "keep": {
        "none": "defect",
        "why": "No single colour fits a gradient, so the bar could not match its page. Nothing changes until an app names a gradient in `--au-pinned-fill`, and the form footer changes only in a frame whose bars are set off from the page."
      },
      "design": ["navigation", "colour"]
    }
  ]
}
```
