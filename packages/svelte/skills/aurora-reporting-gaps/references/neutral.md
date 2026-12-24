# Writing the draft in neutral words

The draft is read by people who have never seen the app, in a public repository that keeps
every word forever. Two tests decide whether it is ready: a stranger cannot tell where it
came from, and a builder can start from it without asking.

## The rewrites

Each row is a kind of sentence that comes naturally while you are inside the app, and what
it becomes.

| In the app's words                                                  | In the draft                                                                                   |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| the product, the organisation, a customer, a person by name         | "an app", "an organisation", "a member", "an administrator"                                    |
| a route or file (`/billing/runs`, `src/lib/billing/RunList.svelte`) | the kind of screen: "a list page with bulk actions", "a settings page"                         |
| a real record ("the March invoice of …")                            | made-up, plainly so: "Invoice 0042, 120.00, due in 10 days"                                    |
| domain words only this app has                                      | the general word, or the pattern: "a recurring charge", "a two-step approval"                  |
| "we need this for the release on Friday"                            | leave it out: urgency is the app's, not the library's                                          |
| "the client wants it pinker"                                        | what is off and beside what: "the outlined card draws a darker edge than the table next to it" |
| a screenshot of the app                                             | the anatomy as parts, and a `demo.html` with made-up data                                      |
| "as discussed", "like in the other app", `#123`                     | say the thing itself; link an issue or pull request of the library by its full URL             |
| "it doesn't work"                                                   | what happens, what was expected, the smallest snippet that shows it                            |
| "add a `foo` prop"                                                  | the task first ("people pick today or yesterday nine times out of ten"), then the sketch       |

Copy in another language: translate labels into English in the draft, and say once, under
Content, which languages the app runs in when a long word or a script matters to the layout.
Where the word's length or script is the evidence, describe it instead ("a 22-character word
with one hyphen"), or take a made-up word of the same length.

## Evidence: what was tried

One entry per component a reasonable person would have reached for. Each says what you did
with it and lands on one verdict:

- **lacks**: the right component, missing a part, a prop or a state. Say which.
- **bends**: you could force it, and here is what forcing took (classes overridden, markup
  copied, behaviour wrapped). This is the strongest evidence: it shows the cost today.
- **wrong job**: its own card says it is for something else. Quote the line of the card.

Say what you really did. A gap found in a review has nothing built: "Looked for a prop that
…, in the types and the source" is an honest entry, an attempt you never made is not. For a
`refinement`, take the verdict that comes nearest: `bends` where a setting or a class can force
the better look, `lacks` where nothing can.

A measurement is evidence when it can be repeated: the value, the story or the smallest
snippet, the width, the theme and the version. It stands in `environment` for a `defect`, in
`useCase` for the other kinds. An older value is measured again on the newest release first.

A cause you name is tested by taking it away. "The table is the nearest of five" fell when the
same question without one word printed no table: the word was the cause. Where you cannot test
it, write what happens and leave the cause to the builder. The same for an example you quote:
open it in the newest release, not in the copy the app has installed.

A test of the library is named in words ("the unit tests of the catalogue"): a path under
`tests/` or `src/` could be the app's own, so the privacy check refuses it.

Two entries are thin; six read as padding. If one of them covers the case after all, you
have no gap, and that is a good outcome.

## The proposal: anatomy before API

Name the parts and what each is for before you name a prop. A builder can turn parts into an
API; a list of props without parts hides what the thing is. Number the parts, mark the
optional ones, and say which sit side by side. Props, events and snippets follow the
charter's words (`value` with `onValueChange`, `open` with `onOpenChange`, `size`, `tone`,
`variant` for look only); `node_modules/@aurora/svelte/CHARTER.md` has them.

Anything with a range (a lifetime, a delay, a density, a threshold) is sketched as a few
named presets plus a custom value, with the default named.

## Decisions for the maintainer

A question of taste is not yours to settle in the draft, and not a reason to leave it vague.
Write it as a decision: the question, two to four options, why a good designer could defend
each, and the one you recommend. An option nobody would choose wastes the maintainer's
attention: leave it out. Options about how a part looks or behaves become live variants to
compare, and more than one may stay as a named value; a yes or no, a wording or a way of
working is one plain pick, so ask it as one. Where you know that the
maintainer has settled the question already, write the settled answer as the recommended option
with its reason, without saying who settled it or when, and leave out what was turned down.

## What to leave empty

A section you do not know (responsive behaviour you did not test, message keys, the size)
stays empty. The page lists empty sections as "triage will ask for", and an honest gap is
cheaper to fill than an invented answer is to catch.

## The stranger read

After `gap check` passes, read `issue.md` top to bottom as someone outside. Ask of every
noun: would I know this word without the app? Ask of the whole: is there one sentence that
only makes sense if you know who wrote it? The scrub catches names it was told; it cannot
catch a sentence like "our treasurer exports this every quarter".
