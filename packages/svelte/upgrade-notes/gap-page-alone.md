# The gap page opens as one file, and a look at a gap changes nothing

- The page `aurora-skills gap present` builds carries its data, so it reads where only `index.html` is shown (a file preview); `gap-data.js` is still written beside it for the commands. A second `gap check` of an unchanged draft changes no file. `gap status` says when a gap that is not filed yet was found on another version than the app has now. `aurora-reviewing-screens` now follows one value of every form from its field to the save, takes stills for what they show, and marks a finding `rare` or `older`.
- Find: `pnpm exec aurora-skills gap status`, then the lines that start with "found on".
- Decide/Do: for each such gap, see that it still holds on the installed version, then set `aurora.version` in its `gap.json` (a defect's `version` too) and run `pnpm exec aurora-skills gap check <slug>`; a gap the newer version closed is kept private with `gap keep <slug>`. Rebuild a page that waits for an answer with `gap present <slug>`: an older page still needs its data file beside it.
- Check: `pnpm exec aurora-skills gap status` prints no "found on" line.
