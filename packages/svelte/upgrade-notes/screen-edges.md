# The edges of a phone's screen follow the theme

- The browser's window has the frame's ground. `body` paints `--au-page-ground`, and an `AppShell` that fills the window
  sets it to its own ground, in every `frame` and at every width. It shows past the page's end, and where a phone paints
  around the page. Before, `body` had `--background` under every frame, so a page with `frame="tone"` or `"sheet"` ended
  in another colour. With `frame="blend"` and without a shell nothing changes.
- One `theme-color` tag follows the theme at run time: the fill of the banner or the top bar, and the page's ground where
  there is no `AppShell` below `provideAurora` or `AuroraRoot`. `themeColor` on `AppShell` or in the context names another:
  `top`, `ground`, `none` or a CSS colour. A `theme-color` tag of the app's own stays in force until the app names one.
- Find: `grep -rnE "theme-color|themeColor" src` and `grep -rnE "(html|body)[^{]*\{[^}]*background|<body[^>]*bg-" src`.
  A background of the app's own on `body` still wins, so it covers the frame's ground.
- Do: take out a background on `html` or `body` that only repeats `--background`. Set another ground once, as
  `--au-page-ground` on `html`. Take out a `theme-color` tag with one fixed colour, or a script that writes it.
  Put `data-theme` and the class or attribute for Dark on `html`.
- Check: on a phone the strip at the notch, the strip at the bottom and the page pulled at both ends, in Light and Dark.

```json aurora-entry
{
  "changes": [
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "Past the page's end the window had --background, also around a frame with another ground.",
      "now": "It has the frame's ground.",
      "keep": {
        "css": "html { --au-page-ground: var(--background); }"
      },
      "story": "components-page-frames-appshell--screen-edges",
      "design": ["colour"]
    },
    {
      "components": ["app-shell", "aurora-root"],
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
    }
  ]
}
```
