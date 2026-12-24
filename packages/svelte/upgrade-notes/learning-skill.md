# A skill that carries what one app learned to the others

- `pnpm exec aurora-skills` also installs `aurora-learning`: one sentence on a fault and one on what
  is right go into a private folder outside the app, and `aurora-skills learn news <app>` lists the
  places where this app has a fault another app had, the workarounds a release made needless, and
  what to look at before `aurora-skills learn close` ticks it off.
- Find: `grep -rlni "aurora" .claude/skills docs`: a register or a skill of your own that does the
  same job.
- Decide: one way only. Keep yours and leave the folder unnamed (`AURORA_LEDGER` unset: the skill
  asks and records nothing), or move its open entries over with `learn add` and remove it.
- Check: `pnpm exec aurora-skills --check` exits 0.
