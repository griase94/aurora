---
name: aurora-reporting-gaps
description: >-
  Turns something the Aurora design system (@aurora/svelte) lacks into a private note in the app and a neutral draft issue that the person sees and files themselves; nothing is ever posted by the agent. Use when no Aurora component fits what a screen needs, when a component had to be bent (classes overridden, markup copied, a wrapper that changes its behaviour), when an aurora-workaround was written, when a library defect or an off-looking default shows up, when an Aurora skill misled you, or when asked to "report this to Aurora", "request a component", "open an issue for the design system", or to answer a question on an issue that was filed this way.
---

# Reporting gaps to Aurora

The app is private; Aurora's repository is public and its history is forever. So a gap leaves
the app in two halves. The app's context stays here, in a note. A **neutral** draft goes to
the library, and only after the person has seen exactly that text on a page and filed it
themselves. You prepare everything. You never post: the filing command refuses to run
without a person at a terminal, and that is the design, not an obstacle.

## Is it a gap?

Decide before you write anything; most "gaps" are a component used against its page.

1. **Search the catalogue.** `pnpm exec aurora-skills choose "<the task in plain words>"`,
   then read the nearest components' cards (`aurora-skills component <Name>`): "use when",
   "not for", the decision table of their cluster. A component that covers the case when
   used as its card says means there is no gap: use it.
2. **Look for it elsewhere.** An existing note: `pnpm exec aurora-skills gap status`. A
   newer release: `pnpm exec aurora-skills notes <current> <latest>`. An open or closed
   issue: `gh issue list -R <owner>/aurora --state all --search "<component> <two words>"`
   (`<owner>/aurora` is the `repository` of `node_modules/@aurora/svelte/package.json`).
   Found: name its URL in the workaround comment and stop here.
3. **Ask whose it is.** Would a second, unrelated app need this? A composition only this
   app needs is the app's own component, built from Aurora's parts and tokens. No gap.
4. **Name the kind.**

| Kind         | It is this when                                                      |
| ------------ | -------------------------------------------------------------------- |
| `request`    | nothing in Aurora does the job                                       |
| `change`     | the right component exists and stops short: a part, a prop, a state  |
| `defect`     | a component does not do what its page or the charter says            |
| `refinement` | it works, and looks or feels off on its own or beside its neighbours |
| `skill`      | an Aurora skill said something wrong or left out what you needed     |

You are past this section when you can say the kind, the components you tried, and for each
one whether it **lacks** the piece, had to be **bent**, or has the **wrong job**.

## Steps

1. **Open the record.** `pnpm exec aurora-skills gap new <slug> --kind <kind> --lang <the
person's language>`. Fill `private` in the app's own words (screen, what the person
   asked for, files, the workaround) and `summary` in the person's language.
   [record.md](references/record.md) has every field.
2. **Keep the app working.** One workaround in one named place, marked
   `aurora-workaround: <what>; gap <slug>; remove when it ships`. Screens stay unblocked;
   the gap is not a reason to stop building.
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
   (customer and product names, people). The check fails on an empty list: a scrub that
   knows no private word proves nothing.
6. **Check, then read it as a stranger.** `pnpm exec aurora-skills gap check <slug>` until
   it exits 0; it writes `issue.md`. Read that file as someone who has never seen the app.
   Could they tell which app, organisation or person it came from? Could they start
   building? Fix the draft, then record what a stranger could tell, in one sentence:
   `pnpm exec aurora-skills gap read <slug> "<the sentence>"`. An edit afterwards asks
   for the read again.
7. **Present.** `pnpm exec aurora-skills gap present <slug>` builds the page and prints its
   path. Show that page to the person. When they are not at this machine, build
   `--hosted` and publish that folder privately: it holds nothing that is not in the draft.
8. **Ask, in their language, and take exactly one of four answers.**
   - _File it_: give them the command to run in their own terminal, in a block of its own:
     `pnpm exec aurora-skills gap file <slug>`. Or they copy the text from the page into
     the form it links. Afterwards run `gap filed <slug> <issue url>` if they used the form.
     A yes in the conversation is their decision, and the filing is still theirs to do.
   - _Change something_: edit the record, then steps 6 and 7 again. Presenting again voids
     an earlier yes, so the person always approves the text that is filed.
   - _Keep it private_: `pnpm exec aurora-skills gap keep <slug>`.
   - _Not now_: leave it presented.
     Nobody there to ask (an unattended run): stop after step 7 and list the page's path in
     your hand-back.
9. **Close the loop.** After filing, put the issue's URL into the workaround comment and
   commit `.aurora/`. A question on the issue is answered the same way: write `reply.md`
   in the record's folder, show it, and the person runs `gap file <slug> --reply reply.md`.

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

Done is one of: the person filed it and the record holds the URL; the person kept it
private; or the page is built, the person has been asked, and your hand-back says it
waits for them. "I drafted an issue" without the page is not done.

## Sources

- The issue forms and the sections triage needs before an issue is ready:
  `.github/ISSUE_TEMPLATE/` and `.github/issue-standard.json` in Aurora's repository.
- `node_modules/@aurora/svelte/AGENTS.md` for the package's own notes.
