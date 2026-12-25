# A gap that somebody reported before can join their issue

- `pnpm exec aurora-skills gap join <slug> <issue url>` ties a record of the app to an issue that exists, from a draft too, and posts nothing. What the app learned and the issue lacks goes there as an answer, on the person's yes for that text: `gap file <slug> --reply <file.md>`. `gap status` follows the issue from then on.
- `gap file --approved` refuses a sentence of four words or more that it finds in a note of the app (Markdown, text, JSON, YAML and the like): a line in a to-do file is not the person's yes.
- Find: `grep -rn "aurora-workaround" src`, those whose issue the app did not file itself.
- Decide/Do: run `pnpm exec aurora-skills` after the bump and commit the installed skills. Where your app has a use or a case that such an issue does not name: `gap new <slug> --kind <kind>`, then `gap join`. An answer there always needs the person's yes; `"filing": "reviewed"` does not cover it.
- Check: `pnpm exec aurora-skills gap status` lists the issue with its state.

```json aurora-entry
{ "skills": true }
```
