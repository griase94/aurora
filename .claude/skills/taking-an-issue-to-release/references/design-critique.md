# The design critique

An independent look at the finished rendering by someone who did not build it: a fresh agent or
a person who gets pictures and the purpose, not the author's reasons. It answers a question the
tests cannot: would somebody who sees this for the first time find it right? What to look for is
in [bar.md](bar.md); this page says when, by whom and until when.

## When

| Moment                                  | How to tell                                                                                   | What happens                                                                                                                                                 |
| --------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Before code                             | the change is one that [designing-a-part.md](designing-a-part.md) is for (its first sentence) | no critique yet: its steps 1 to 3, up to the chosen direction. A choice that is the maintainer's is a decision (station 4)                                   |
| Before pictures go to whoever decides   | somebody is about to be asked "which one?" or "is this right?"                                | the critique on every option, each at its best; the question goes out with the result                                                                        |
| Before the pull request is marked ready | the diff changes what a story or a page renders                                               | the critique once, on the final rendering. For a new component or page also a check of its robustness: keyboard, names, contrast, 200 % text, reduced motion |
| After a changed default                 | the pictures before and after differ                                                          | the critique on the pairs that differ, and only on those                                                                                                     |

No critique when nobody can see the change: tests, tooling, the text of a page, types, a refactor
whose pictures are equal. None after each small fix either: collect the fixes, then look once.

## What the judge gets

- One sentence: what a person does here, and where they are while doing it (a phone in one hand,
  a desk).
- Pictures at 390 and 1440 px, Light and Dark; what changes with width
  (the rule "Five widths" in `AGENTS.md`) at 390, 744, 1024, 1440 and 3440 px. The same story before and after when something existed before. Content
  as it really comes: the longest label, the empty state, the error.
- After a change to something other parts draw with (a helper, a token, a part inside parts): not
  only the page the fault was reported on. The line `CI also opens …` of `pnpm verify --browser`
  names pages that show it; take one of each family, before and after, and give the judge the
  pairs that differ. A fix that is right in one place can be rough in the next, and it reaches
  both in the same release.
- Where the look depends on what fits (a fade, a wrap, a cut, an overflow mark): the widths around
  the edge, one picture each: the last item fits whole, it only just fits, the next one shows a few
  pixels, it shows half. The usual widths hit these by chance.
- The diff or the branch, to find causes. Not the author's account of why it looks this way.
- What was decided: the component's page with its named looks, `PRODUCT.md` (for whom), `DESIGN.md`
  (the rules of the look, and whether the library, an app or a brand decides a thing) and
  `.impeccable/critique/ignore.md` (deliberate choices, in exact words). A documented choice is no
  finding; what it does to a reader (too little contrast, a state nobody can read) still is.

## What the judge does

1. Looks at the pictures before any code, the phone first, and writes down the first three things
   that catch the eye. Are they the three that should?
2. Goes through [bar.md](bar.md), then asks: is there one main action, and is it the loudest thing?
   Do edges that belong together line up? Does every state say what it is without its colour? Can
   someone who has never seen the product understand each word? Does the wide picture use its
   room, or stretch? Does the tablet use its room (a narrow form may stand well placed in it), or is it a phone blown up?
3. Tries to break it: the longest text, no data, a value below zero, 320 px, 200 % text. Asks for
   a picture at a width between two given ones where something would move or be cut.
4. Reads the code only to name the cause of each finding.

## What comes back

A ranked list. Each finding has a severity, the picture and its width, what is wrong, what it costs
the person, the cause as `file:line` and a fix in one sentence. At the end: what was not looked at.

- **Blocker:** a person cannot finish, or is told something false.
- **Major:** a person hesitates, misreads or has to try twice; or it is plainly unfinished at one of
  the widths.
- **Minor:** better with the fix, fine without it.

A break at 744 or 1024 that `main` has too is listed apart, for an issue of its own: it has no
severity here and does not keep the critique open.

Taste that costs nobody anything is no finding. It is a question, with the options side by side.

## When it is done

When no blocker and no major is open. The judge who found something looks at the new picture of
exactly that and hunts for nothing new. Three rounds at most; what is still open then is a question
for the maintainer, shown as live options with the recommended one named, or an issue. The pull
request says that a fresh agent or a person who did not build it looked (the role, never a name),
what was found, what changed and what nobody looked at. When you can start no fresh agent and ask
nobody, it says that instead: your own look at your own work is not the critique.
