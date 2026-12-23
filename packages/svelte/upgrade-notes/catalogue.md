# A catalogue to choose components from

- The package ships `catalog.json` (per component: when to use it, what it is not for and what
  to take instead) and two commands that read it: `pnpm exec aurora-skills choose "<task>"` and
  `pnpm exec aurora-skills component <Name>`. The skill `aurora-building-screens` chooses
  components with them. `kit.json` and `llms.txt` are unchanged.
- Find: `ls .claude/skills/aurora-building-screens`, the app's installed copy of the skill.
- Decide/Do: run `pnpm exec aurora-skills` after the bump and commit the installed skills, so
  the app's copy of the skill matches the package. Nothing else to do.
- Check: `pnpm exec aurora-skills --check` exits 0, and `pnpm exec aurora-skills component Button`
  prints a card.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "combobox",
        "radio-group",
        "switch"
      ],
      "look": "same",
      "why": "Only their documentation and the catalogue changed."
    }
  ]
}
```
