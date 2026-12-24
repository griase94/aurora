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

Nothing here is public. An issue in Aurora's repository starts in `aurora-reporting-gaps`, with
a person's yes for the text.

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
- `--at`: a place where it can be seen in the committed code.
- `--from`: `review`, `person` (somebody said it), `upgrade`, `task`.
- `--impact`: `loses-input`, `blocks` or `look`. It decides what is judged first.
- `--app`: the app's id in the ledger's `ledger.json`.

One fault, one learning: two faults on one screen are two. The command says when the ledger
knows it already and adds your place to it; that is a good outcome, a second sighting is what
moves a learning forward.

**Not a learning:** a typo, a fault of the app's own logic, a wish without a screen behind it,
a look the person chose for this app alone. A check in Aurora that finds the fault already
(`pnpm exec aurora-skills check-screen <file>`) means the fault is fixed here and nothing is
recorded.

## When to do it

- After a review: one per finding whose cause is how a component behaves, looks by default or
  is described. The report's gap candidates are such findings.
- After a fix that changes how an Aurora component is used, or overrides its look.
- After an upgrade: one per place where the notes, a codemod or a command sent you wrong.
- When the person says what bothers them on a screen: in their sense, `--from person`.

## What is new for this app

```sh
pnpm exec aurora-skills learn news <id>
```

It prints two lists and keeps them in the ledger's `news/` folder:

1. **You have this too**: `path:line`, a rule and what to do. Another app had this fault; the
   newest rules looked for it here. Open each place first: a rule reads the text and not the
   screen. Real: fix it as the line says, with a test that fails before the fix. Not real: put
   `aurora-check-ignore <rule>: <reason>` in a comment on the line before it, and write a
   learning on the rule itself (`--part aurora-building-screens --from task`).
2. **You can delete this**: workarounds whose cause is gone in the named version. Move to that
   version first (`aurora-upgrading`), delete the workaround and its comment, and look at the
   screen again.

Work through both in one pull request of the app, or in the one that upgrades it. A learning
counts as solved when its marker is gone and its rule finds nothing, in every app that had it:
nobody has to report back.

## If this skill misled you

Record it as a learning: `--part aurora-learning --from task`.

## Check your work

```sh
pnpm exec aurora-skills learn status            # your learning is listed under new
pnpm exec aurora-skills learn news <id>         # after fixing: the places you fixed are gone
```

Done is: every fault you met is in the ledger or named in your hand-back with the reason why
not, and for each line of the news you can say fixed, ignored with a reason, or left and why.
