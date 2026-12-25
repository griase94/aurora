# From a template

A template is a whole screen that ships as source. It is a start, not a dependency: `add`
copies it into the app, and the copy is the app's own from then on.
`pnpm exec aurora-templates show <id>` is the list to work through; the screen is done when
every line of it has an answer in the app's code and nothing of the sample is left.

1. **Copy:** `pnpm exec aurora-templates add <id> --dry-run` prints what would be written,
   the same command without the flag writes it. In an app with a `src/lib` the files go to
   `src/lib/screens/<id>`; `--to <dir>` names another place, and an app without `src/lib`
   has to name one. It never overwrites, and the first line of each file says which
   template and version it came from: leave that line in.
2. **Data:** give the screen every prop "Data" lists, from the route's `load` and its form
   action. The screen fetches nothing itself: `undefined` means still loading, an empty
   array means none.
3. **Change first:** work through "Change first" in its order. It names the places that
   are certain to differ in this app: the fields or columns, the record's shape, the frame.
4. **Decisions:** each one is a choice the template made for a generic case, with its
   options. Answer every one for this app; one the task does not answer is a question for
   the person, in the decision's own words. The hand-back lists every decision and what you
   took (`pnpm exec aurora-templates show <id>` prints them again), first those the task did
   not answer and nobody could be asked: the owner cannot know there was a choice.
5. **States:** render each state "States" lists once with the app's data, as the check
   at the end of the skill asks for any screen. The fixtures show what each state's props
   look like.
6. **The sample goes:** every sentence of the English sample copy becomes the app's own
   words in the app's language, and `fixtures.ts` is deleted once the route feeds the
   screen. `grep -rn "aurora-template:" src` lists the copies; a made-up name or a sample
   sentence left in one is a finding. What the sample promises or points at (a number of
   days, a limit, a contact, a privacy notice) is the app's to promise: keep one only when
   the task or the app's own pages say it, and list the rest in your hand-back as open.
7. **Known gaps stay as they are:** a stand-in a template brings (a part the library does
   not have yet) is on the library's list already: the template's manifest records it.
   Keep it and report nothing.

The screen rules and the checks of the skill hold for the copy as for any screen.

## When no template fits

That is the common case: build the screen from parts. A template that nearly fits is not
bent into shape; its "Not for" lines say what to take instead. A screen that any app of this
kind would need and no template covers (a list with filters, a record's page, a sign-in) is a
gap of kind request: build it from parts first, then take it to the skill
`aurora-reporting-gaps`.
