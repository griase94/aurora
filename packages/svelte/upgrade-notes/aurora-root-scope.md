# AuroraRoot stamps density and mode only where you name them

- An `AuroraRoot` without `density` or `mode` no longer writes `data-aurora-density="comfortable"` and `data-aurora-mode="system"` on its element. The page's own values on `<html>` reach the content. A root with a brand id or a `data-theme` still carries a mode, `system` unless named. `useAurora().density` and `.mode` are unchanged.
- Find: `grep -rn "<AuroraRoot" src` and `grep -rn "data-aurora-\(density\|mode\)" src tests`.
- Do: a stylesheet or a test that reads one of the attributes from a root that names neither needs the value on the root: `<AuroraRoot density="comfortable" mode="system">`. A root without a brand id, a `data-theme` or a `mode` no longer follows a Dark device by itself: name `mode="system"` where it should. Dialogs and sheets take the density from the context, so an app that sets it on `<html>` names it on the root as well.
- Check: a Dark page and a compact page, with a dialog open in each.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "aurora-root"
      ],
      "look": "changed",
      "was": "A root that named neither density nor mode set comfortable and system for its content, whatever the page said on `<html>`.",
      "now": "The page's own density and mode reach the content, and a root without a brand or a theme no longer turns dark with the device by itself.",
      "keep": {
        "manual": "Where no `AuroraRoot` or provider names them, put `density=\"comfortable\"` and `mode=\"system\"` on the outermost `AuroraRoot`. A root inside another one stays as it is."
      },
      "design": [
        "colour",
        "layout"
      ]
    }
  ]
}
```
