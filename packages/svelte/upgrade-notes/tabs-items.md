# Tabs reads `items`, draws its own panels, and its slots moved

- `items` with `getKey` and `getLabel` replaces `tabs`, and `panel` (or `TabPanel`, for a panel elsewhere) replaces a panel wired with `tabId` and `tabPanelId`. The old props are deprecated and work as before, with the same ids.
- For every strip, old props included: `[data-slot="tabs"]` is the frame now and the tablist is `[data-slot="tabs-list"]`. `tabs-underline`, `tabs-soft` and `tabs-track` are gone: the frame's look is in `data-variant`. A tab's `data-state` is `active` or `inactive` in every look (`on` or `off` in `segmented` before). `data-active` stays for now. A tab with `href` warns once in development, because it is announced as a tab and opens a page.
- Find: `grep -rnE 'data-slot[*^$]?="?tabs|data-state="?(on|off)' src tests`; the callers with `grep -rnE "<Tabs|tabPanelId|tabId\(" src`.
- Do: change selectors that mean the tablist to `tabs-list`, and those that mean the frame to `tabs`. Run `pnpm exec aurora-codemods --rule tabs-items src` for a dry run, then with `--write`, and read its notes: it moves lists written out in the file and reports the rest, panels wired by hand included.
- Decide: a strip moved to `items` gets new ids (`<strip>-tab-<key>`), so move its panel in the same step, and any test that finds a tab by `#tab-…`. For links between pages use a `nav` with `aria-current="page"`.
- Check: a page with tabs, with the keyboard only: the arrow keys change the tab, and the next Tab press reaches the panel.

```json aurora-entry
{
  "changes": [
    {
      "components": ["tabs"],
      "look": "same",
      "why": "The strip keeps its looks; the lock and the bubble with a reason show only for a tab that names a reason."
    }
  ],
  "codemods": ["tabs-items"]
}
```
