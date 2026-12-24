# A navigation colour of your own stays out of the bars a page pins

- Fixes a fault that came with the named look of the app frame: with a dark `--au-app-shell-nav-surface` a pinned list head, action bar or selection dock took that colour on a phone, under the page's dark text. They keep the page's ground again. An app that never set that hook sees no change.
- Find: `grep -rn "app-shell-nav-surface" src`.
- Do: remove what an app added against it, such as an `--au-app-shell-bar-surface` set only to keep those bars light. `--au-app-shell-bar-surface` still reaches the shell's bars and the pinned bars alike, so name a colour there that the page's text reads on.
- Check: a long list and a page with a sticky action bar on a phone, scrolled, in Light and Dark.

```json aurora-entry
{
  "changes": [
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "In an app with a navigation colour of its own, a list's stuck head and, on a phone, an action bar or a selection dock had that colour under the page's dark text.",
      "now": "They keep the page's ground; only `--au-app-shell-bar-surface` still reaches them.",
      "keep": {
        "none": "defect",
        "why": "Dark text stood on a dark bar. An app that never set the hook sees no change."
      },
      "design": ["navigation", "colour"]
    }
  ]
}
```
