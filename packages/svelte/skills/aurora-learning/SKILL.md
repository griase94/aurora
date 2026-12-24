---
name: aurora-learning
description: >-
  Writes down in one sentence what an app just taught about Aurora, so the library and every other app profit, and shows an app what the library has learned since: faults it shares with other apps and workarounds it can delete. Use when a review or a person finds a fault on a screen, when a fix changes how an Aurora component is used, when the same override is written again, when an upgrade stumbled, or when asked "what is new for this app", "what can we delete", "remember this for the next app" or "record a learning".
---

# Learnings

A learning is one sentence on what went wrong and one on what is right, with the place in the
code. It costs a minute, so write it when you see it. Whether it becomes a check, an issue or
nothing is decided later, by somebody who sees the learnings of every app.

It goes into the **ledger**, a private folder outside every app. The commands find it through
`AURORA_LEDGER` or `--ledger <folder>`. Neither is set: ask the person where theirs is. They
have none: put the two sentences into your hand-back and go on.

Nothing here is public. An issue in Aurora's repository starts in `aurora-reporting-gaps`, and
only that skill says who may let its text go out.

## Write one down

```sh
pnpm exec aurora-skills learn add --app <id> --part date-field \
  --saw "The date field and the submit stayed narrow between full-width fields" \
  --right "Every control of a stacked form is as wide as its row" \
  --at "src/routes/pay/+page.svelte:366" --from review --impact look
```

- `--part`: the component as the library names its folder (`date-field`), or the skill's name.
- `--saw`: what a person noticed, not your guess at the cause. `--right`: how it should be, in
  words that hold for another app too.
- `--at`: a place where it can be seen in the committed code. Only when it is fixed already, add
  the commit from before the fix, `src/routes/pay/+page.svelte:366@3f2a91c`; a fault that still
  stands gets no commit.
- `--aurora`: the version this checkout pins, when you are on an upgrade branch. Without it the
  command takes the version of the branch the ledger names (with `@<commit>`, the version at
  that commit), and a fault that came back looks like one the upgrade will cure.
- `--from`: `review`, `person` (somebody said it), `upgrade`, `task`.
- `--impact`: `loses-input`, `blocks` or `look`. It decides what is judged first.
- `--app`: the app's id in the ledger's `ledger.json`.

One fault, one learning: two faults on one screen are two. The same words again add your place
to the record there is. In other words it becomes a new record, and the command lists the ones
that sound alike: read them, and when one tells the same fault, run the `same-as` command it
prints. A second app moves a learning up the list.

Then commit the ledger folder (`git add -A && git commit`): the commands only write files.

An Aurora skill that misled you is one line in the app's `.aurora/skill-notes.md`, not a
command here: the harvest reads those lines.

**Not a learning:** a typo, a fault of the app's own logic, a wish without a screen behind it,
a look the person chose for this app alone. A check in Aurora that finds the fault already
(`pnpm exec aurora-skills check-screen <file>`) means the fault is fixed here and nothing is
recorded.

## When to do it

- After a review: one per finding whose cause is how a component behaves, looks by default or
  is described. The report's gap candidates are such findings.
- After a fix that changes how an Aurora component is used, or overrides its look.
- After an upgrade: one per place where a component or a command surprised you.
- When the person says what bothers them on a screen: in their sense, `--from person`.

## What is new for this app

```sh
pnpm exec aurora-skills learn news <id>
```

It prints its lists and keeps them in the ledger's `news/` folder:

1. **Found by rules this app does not have yet**: `path:line`, a rule and what to do. Most of these
   rules exist because an app had the fault; the newest ones looked for it here. Open each place
   first: a rule reads the text and not the screen. Real: fix it as the line says, with a test
   that fails before the fix. Not real: put `aurora-check-ignore <rule>: <reason>` in a comment
   on the line before it, and a line on the rule into `.aurora/skill-notes.md`.
2. **You can delete this**: workarounds whose cause is gone in the named version. Move to that
   version first (`aurora-upgrading`), delete the workaround and its comment, and look at the
   screen again.
3. **Look, then close**: every other place of a learning whose answer is out, with what the command
   can tell about it. Open it, fix what still holds, or delete the answered line in your notes.

Work through them in one pull request of the app, or in the one that upgrades it. The command
reads the branch the ledger names for the app, not your checkout: a place you fixed leaves the
first two lists once the fix is on that branch and fetched. Until then hold your fix against the
checks below.

Nothing counts as solved by itself. Once the fix is on that branch and you have seen every place of
a learning in this app clean, say so:

```sh
pnpm exec aurora-skills learn close <id> --app <id> --why "<what you looked at>"
```

It refuses while it can still see the fault. It cannot see everything, so your look counts.

## If this skill misled you

One line in the app's `.aurora/skill-notes.md`: the skill, the Aurora version, what it said or
left out, what was right.

## Check your work

```sh
pnpm exec aurora-skills learn status            # your learning is listed, in your words
pnpm exec aurora-skills check-screen <file>     # after fixing: the rule finds nothing there
```

Done is: every fault you met is in the ledger or named in your hand-back with the reason why
not, and for each line of the news you can say fixed, closed, ignored with a reason, or left and why.
