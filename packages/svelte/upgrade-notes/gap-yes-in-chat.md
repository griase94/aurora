# A gap is filed on the person's yes in the conversation

- `aurora-reporting-gaps` no longer hands the person a command to run. The agent shows the page with the draft and asks; on the person's yes it files with `pnpm exec aurora-skills gap file <slug> --approved '<their words>' --shown <hash>` (the hash under the draft on the page it showed), and the record keeps the words, the time and the hash of the text they covered (`approval` in `gap.json`). A yes for a text that is no longer the draft files nothing. Nothing else changed in what protects the app: no yes, no issue; the privacy check; one yes for one text. The person's own terminal (`gap file <slug>`, which asks for the slug) and the form on GitHub stay as a second way.
- Find: `pnpm exec aurora-skills gap status` lists the records; one that says `presented` waits for an answer. `grep -rn "gap file" .claude docs` finds notes of the app's own that tell a person to run the command.
- Decide/Do: run `pnpm exec aurora-skills` after the bump and commit the installed skills. Rebuild the page of a record that waits (`pnpm exec aurora-skills gap present <slug>`): the new page offers the line to say yes with. An instruction of the app's own that says "the person files, the agent never does" now contradicts the skill: reword it to "only on the person's yes for the page they were shown", or keep the stricter rule on purpose and say so there.
- Check: `pnpm exec aurora-skills --check` exits 0. A record filed this way shows `approval` in its `gap.json`.

```json aurora-entry
{ "skills": true }
```
