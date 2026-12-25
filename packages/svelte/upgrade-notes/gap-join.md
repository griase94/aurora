# A gap that somebody reported before can join their issue

- `pnpm exec aurora-skills gap join <slug> <issue url>` ties a record of the app to an issue that exists, from a draft too, and posts nothing. What the app learned and the issue lacks goes there as an answer, on the person's yes for that text: `gap file <slug> --reply <file.md>`. `gap status` follows the issue from then on.
- Find: `grep -rn "aurora-workaround" src`, those whose issue the app did not file itself.
- Decide/Do: run `pnpm exec aurora-skills` after the bump and commit the installed skills. Join an issue where your app has a use or a case that it does not name.
- Check: `pnpm exec aurora-skills gap status` lists the issue with its state.
