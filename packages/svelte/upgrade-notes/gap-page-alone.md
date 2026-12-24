# The gap page opens as one file, and a look at a gap changes nothing

- The page `aurora-skills gap present` builds carries its data, so it reads where only `index.html` is shown (a file preview); renderings and a demo stay files beside it, and `gap-data.js` is still written for the commands. A second `gap check` of an unchanged draft changes no file. `gap status` says when a gap that is not filed yet was found on another version than the app has now. `aurora-skills component` names the component a part such as `SheetContent` belongs to. `aurora-reviewing-screens` now follows one value of every form from its field to the save, takes stills for what they show, and marks a finding `rare` or `older`. The screen skills look at a screen in a very wide window (3440 px) too, and `aurora-reporting-gaps` and `aurora-theming` say that a setting an app needs only to look right is a gap to report.
- Find: `pnpm exec aurora-skills gap status`, then the lines that start with "found on".
- Decide/Do: run `pnpm exec aurora-skills` after the bump and commit the installed skills. For each gap found on another version, see that it still holds on the installed one, then set `aurora.version` in its `gap.json` (and the version in the draft of a defect or a skill gap), run `pnpm exec aurora-skills gap check <slug>` and, for a page that waits for an answer, `gap present <slug>`: an older page names the old version and still needs its data file beside it. A gap the newer version closed is kept private with `gap keep <slug>`.
- Check: `pnpm exec aurora-skills gap status` prints no "found on" line.

```json aurora-entry
{ "skills": true }
```
