# The edges of a phone's screen follow the theme

- Around an `AppShell` that fills the window, `html` and `body` have the colour of what stands at the window's edges: the
  bars' fill on a phone, and in `frame="tone"` at every width, else the frame's ground. It shows past the page's end and
  in an empty scrollbar gutter. A phone is reported to show it around its notch and under its own bars too; that is not yet
  seen on a device. Before, `body` had the page's background (`bg-background`) under every frame.
  With `frame="blend"` and the default colours no colour changes, and none on a page without a shell.
  It is plain CSS on `html` and `body`, so a change of mode, brand or theme while the app runs changes it with the rest of the page.
  Safari on an iPhone or iPad keeps its old strips on a scrolled page, so there the page grows by one pixel for two frames after a change, also without a shell, below a provider: that made it read them again in the iOS 27.3 simulator, with test pages, not with this shell. A script that writes a colour on `html` or `body` when the theme changes has to go: it holds the old colour. A bar of your own at the
  window's edge needs a solid `background-color`: one with only a blur or a gradient is not read.
- One `theme-color` tag follows the theme at run time: the fill of the banner or the top bar, and the page's ground where
  there is no `AppShell` below `provideAurora` or `AuroraRoot`. `themeColor` on `AppShell` or in the context names another:
  `top`, `ground`, `none` or a CSS colour. A `theme-color` tag of the app's own stays in force until the app names one.
- Find: `grep -rnE "theme-color|themeColor|--au-app-shell-(ground|bar-surface|nav-surface)|(documentElement|body)\.style" src`, and
  `grep -rnE -A8 "(^|[[:space:],}(])(:root|html|body)[^{;]*\{|<(html|body)" src | grep -E "(^|[^-]|-[0-9]+-)background(-color|-image)?:|bg-"`. The second lists every
  background near `:root`, `html` and `body`; read the lines above each hit.
- Do: take out a background on `html` or `body` that only repeats the page's background: outside Tailwind's base layer it covers
  the new colour. One with a colour of its own on `html` inside that layer, or in `aurora.base`, no longer counts beside a shell: name it as
  `--au-page-ground` on `html`. That paints `body` too, also on a page without a shell. Where a bar or the ground has a gradient, name a flat colour as `--au-page-ground` on `html`: it
  is one colour for the whole window, so it meets the gradient without a seam only where the gradient ends in it, at the top and at the bottom. Set the
  shell's colours on `html`, not on the shell. Surface tokens that your own CSS sets on `body`, such as `--au-surface`, go on `html` too: `html`
  paints its own now, so the gutter and the pull past the page's end would be light beside a dark `body`. Take out a `theme-color` tag with one fixed colour, and a script that writes
  it; mark a pair for the first paint with `data-aurora`. Put `data-theme` and the class or attribute for Dark on `html`.
- To keep the former look: the CSS below for the window, and for the tag `themeColor="none"` on `AppShell`, or once in
  `provideAurora` or `AuroraRoot`, which also covers pages without a shell. A shell takes the context's value unless it
  names its own.
- Check: on a phone the strip at the notch, the strip at the bottom and the page pulled at both ends, in Light and Dark.

```json aurora-entry
{
  "changes": [
    {
      "components": ["app-shell", "styles"],
      "look": "changed",
      "was": "body had the page's background around every frame, and only a sheet from 40rem whose document scrolls gave html its ground.",
      "now": "The window has the bars' fill on a phone and in tone, else the frame's ground.",
      "keep": {
        "css": ":is(body, html:not(:has([data-slot=\"app-shell\"][data-frame=\"sheet\"][data-canvas=\"wide\"][data-scroll=\"document\"]))) { --_page-ground: initial; }"
      },
      "story": "components-page-frames-appshell--screen-edges",
      "design": ["colour"]
    },
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "The page had no theme-color tag unless the app wrote one.",
      "now": "One tag follows the bar's fill and the theme.",
      "keep": {
        "prop": {
          "component": "AppShell",
          "name": "themeColor",
          "value": "none"
        }
      },
      "story": "components-page-frames-appshell--screen-edges",
      "design": ["colour"]
    },
    {
      "components": ["aurora-root", "_shared"],
      "look": "changed",
      "was": "A page without a shell had no theme-color tag unless the app wrote one.",
      "now": "One tag has the page's ground and follows the theme.",
      "keep": {
        "prop": {
          "component": "AuroraRoot",
          "name": "themeColor",
          "value": "none"
        }
      },
      "design": ["colour"]
    }
  ]
}
```
