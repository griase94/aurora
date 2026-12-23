---
name: aurora-reporting-gaps
description: >-
  Turns something the Aurora design system (@aurora/svelte) lacks into a private note in the app and a neutral draft issue that the person sees and files themselves; nothing is ever posted by the agent. Use when no Aurora component fits what a screen needs, when a component had to be bent (classes overridden, markup copied, a wrapper that changes its behaviour), when an aurora-workaround was written, when a library defect or an off-looking default shows up, when an Aurora skill misled you, or when asked to "report this to Aurora", "request a component", "open an issue for the design system", or to answer a question on an issue that was filed this way.
---

# Reporting gaps to Aurora

The app is private; Aurora's repository is public and its history is forever. So a gap leaves
the app in two halves. The app's context stays here, in a note. A **neutral** draft goes to
the library, and only after the person has seen exactly that text on a page and filed it
themselves. You prepare everything and stop at the page. Filing is the person's act: they
run the command in their own terminal, read the text it prints and type the slug. The
command refuses where it can see an agent or no terminal; where it cannot see one, the rule
holds all the same. `gap file` is never yours to run, in any wrapping (a pseudo-terminal, a
changed environment, the script imported), and a gap never goes out through `gh` directly.

## Is it a gap?

Decide before you write anything; most "gaps" are a component used against its page.

1. **Search the catalogue.** `pnpm exec aurora-skills choose "<the task in plain words>"`,
   then read the nearest components' cards (`aurora-skills component <Name>`): "use when",
   "not for", the decision table of their cluster. A card is a summary: before you call
   it a gap, read the component's props (`node_modules/@aurora/svelte/kit.json`, or its
   types and source there), and the call in the app: a prop or class the app itself passes
   may be what stops it. A component that covers the case means there is no gap. Say what
   covers it (the prop, the line), use it if the task asked for the behaviour, and stop.
   When neither the card nor the page said so, that silence is the gap: kind `defect`.
2. **Look for it elsewhere.** An existing note: `pnpm exec aurora-skills gap status`, and
   the app's older register if it kept one. A newer release:
   `pnpm exec aurora-skills notes <current> <latest>` (current: the version the app's
   `package.json` pins; latest: `gh release list -R <owner>/aurora --limit 1`). An open or
   closed issue: `gh issue list -R <owner>/aurora --state all --search "<component> <two
words>"` (`<owner>/aurora` is the `repository` of
   `node_modules/@aurora/svelte/package.json`). Found, you stop here: a note is this gap
   already (add what you learned to it); a release that carries it is a bump
   (`aurora-upgrading`); an issue goes into the workaround comment by its URL.
3. **Ask whose it is.** Would a second, unrelated app need this? A composition only this
   app needs is the app's own component, built from Aurora's parts and tokens. No gap.
4. **Name the kind.**

| Kind         | It is this when                                                                  |
| ------------ | -------------------------------------------------------------------------------- |
| `request`    | nothing in Aurora does the job                                                   |
| `change`     | the right component exists and stops short: a part, a prop, a state              |
| `defect`     | it does not do what its page or the charter says, or the page is wrong or silent |
| `refinement` | it works, and looks or feels off on its own or beside its neighbours             |
| `skill`      | an Aurora skill said something wrong or left out what you needed                 |

You are past this section when you can say the kind, the components you tried, and for each
one whether it **lacks** the piece, had to be **bent**, or has the **wrong job**.

## Steps

1. **Open the record.** `pnpm exec aurora-skills gap new <slug> --kind <kind> --lang <the
person's language>`. The slug is in general words (`row-count-badge`, not the screen's
   name): the page shows it. Fill `private` in the app's own words (screen, what the person
   asked for, files, the workaround) and `summary` in the person's language.
   [record.md](references/record.md) has every field. A version of `0.0.0` there means the
   package is read from a workspace: write the version the app pins.
2. **Keep the app working.** One workaround in one named place, marked
   `aurora-workaround: <what>; gap <slug>; remove when it ships`. Screens stay unblocked;
   the gap is not a reason to stop building. A gap that needs none (the page was silent,
   the component works) says so in the record's `workaround.what`.
3. **Write the draft in neutral words** (`public`, English). The reader has never seen this
   app and must be able to build from the text alone: the task in general nouns, made-up
   data, each component you tried and why it falls short, the anatomy before the API, open
   questions of taste as decisions with options a good designer could defend and the one
   you recommend. Leave a section empty when you do not know; triage asks for it. Before
   your first draft read [neutral.md](references/neutral.md): it shows the rewrites.
4. **Add a demo when a picture says it faster**: `demo.html` in the record's folder, HTML
   and CSS only, made-up data, the states side by side. Screenshots of the app go into
   `shots/` and stay private.
5. **Fill the private terms once per app.** `pnpm exec aurora-skills gap terms --seed
--write`, then ask the person to prune the ordinary words and add what only they know
   (the organisation's name, customer and product names, people). The check fails on an
   empty list: a scrub that knows no private word proves nothing. Nobody there to ask: add
   the names you can see in the app yourself, go on, and say in your hand-back that the
   list wants their eye.
6. **Check, then read it as a stranger.** `pnpm exec aurora-skills gap check <slug>` until
   it exits 0; it writes `issue.md`. Read that file as someone who has never seen the app.
   Could they tell which app, organisation or person it came from? Could they start
   building? Fix the draft, then record what a stranger could tell, in one sentence:
   `pnpm exec aurora-skills gap read <slug> "<the sentence>"`. An edit afterwards asks
   for the read again.
7. **Present.** `pnpm exec aurora-skills gap present <slug>` builds the page and prints its
   path. Show that page to the person. When they read it somewhere else and you have a
   private place to publish to, build `--hosted` and publish that folder. It leaves out the `private` half and the
   screenshots and keeps the rest: the draft, your summary, the stranger sentence, the
   slug. The build scrubs each of those and refuses on a hit, so keep the summary free of
   private words too.
8. **Ask, in their language, and take exactly one of four answers.**
   - _File it_: give them the command to run in their own terminal, in a block of its own:
     `pnpm exec aurora-skills gap file <slug>`. It prints the whole text and the hash the
     page shows, then asks for the slug. Or they copy the text from the page into the form
     it links. Afterwards run `gap filed <slug> <issue url>` if they used the form.
     A yes in the conversation is their decision, and the filing is still theirs to do.
   - _Change something_: edit the record, then steps 6 and 7 again, and show the new page.
     An earlier yes was for the earlier text; the person reads the new one before filing.
   - _Keep it private_: `pnpm exec aurora-skills gap keep <slug>`.
   - _Not now_: leave it presented.
     Nobody there to ask (an unattended run): stop after step 7 with the local page and
     list its path in your hand-back.
9. **Close the loop.** After filing, put the issue's URL into the workaround comment and
   commit `.aurora/`. `gap status` says when a question waits on the issue. It is answered
   the same way: write `reply.md` in the record's folder, show it, and the person runs
   `gap file <slug> --reply reply.md`. What a closed issue asks of the app (shipped,
   declined, a duplicate) is step 9 of `aurora-upgrading`.

## If this skill misled you

One line in `.aurora/skill-notes.md`: the skill, the Aurora version, what it said or left
out, what was right. Write it only when something went wrong; `aurora-upgrading` offers
these notes to the person at the next bump, and they travel as kind `skill`.

## Check your work

```sh
pnpm exec aurora-skills gap check <slug>     # exit 0: complete, within limits, scrub clean
pnpm exec aurora-skills gap status           # the record says presented, filed or kept-private
grep -rn "aurora-workaround" src             # each one names a gap slug or an issue URL
git status --short .aurora                   # no shots/ and no presentation/ staged
```

Done is one of: it was no gap, and you said what covers the case; the person filed it and
the record holds the URL; the person kept it private; or the page is built, the person has
been asked, and your hand-back says it waits for them. "I drafted an issue" without the
page is not done.

## Sources

- The issue forms and the sections triage needs before an issue is ready:
  `.github/ISSUE_TEMPLATE/` and `.github/issue-standard.json` in Aurora's repository.
- `node_modules/@aurora/svelte/AGENTS.md` for the package's own notes.
