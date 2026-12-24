# Triage while the maintainer looks afterwards

For a repository whose `.github/issue-standard.json` holds `"writes": "reviewed"`. Only the
maintainer changes that value, in a pull request of their own or on their word in this
conversation. Steps 1 to 4 of the skill stay as they are. In place of steps 5 and 6:

1. **A second reader takes the page.** Somebody who did not judge: a subagent with a new
   context, or a colleague. They get the page, the issue standard and the repository at
   `origin/main`, not your reasons. For each entry they open the source the verdict rests on,
   and read the comment `node scripts/triage.mjs apply` would post, as the reporter and as a
   stranger: is it right, is it kind, does it name an app, a person or anything private?
   Settle every point, rebuild the page, let them read what changed. Only "nothing left" goes on.
2. **Write what is safe to write.** `node scripts/triage.mjs apply --confirm` for `ready`,
   `needs-info`, `defer`, `shipped` and `duplicate`. An `out-of-scope` closes what somebody
   asked for: clear that verdict, keep the entry's `note`, and name it in your report.
3. **Start from the top of the first tranche**, one issue per builder:
   `node scripts/triage.mjs brief <n> --size <s> --start`. The builder takes the recommended
   option of each decision and says so in the pull request. A decision nobody recommended, a
   changed default and a new look wait for the maintainer.
4. **Report** every write with its address, who read it, what waits and why. The maintainer
   turns any of it round with a word: reopen, relabel, edit the comment.
