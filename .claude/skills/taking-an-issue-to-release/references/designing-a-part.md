# Designing a part, before and while building it

For a new component, a new look with a name of its own, or a redraw that changes most of a part's
stories. A design skill with steps for shaping, layout, writing, hardening and polish helps here;
without one, take the steps by hand. The order matters more than the tool.

1. **Look for what exists.** A shipped component, a named look or a setting that does it ends the
   work here.
2. **Shape it on one page, before the component's code** (it goes into the pull request's **What**):
   who uses it and where they stand, the one thing it must get right, its anatomy, every state,
   the range of its content (shortest, longest, none, wrong), what can be set, and what it is not
   for. No app's name, words or data in it: if the page needs one to make sense, the part is the
   app's.
3. **Two or three directions, live, different in structure,** not in a radius. Live means a
   throwaway story or a plain page in a browser; the component's own code is not touched yet. Choose
   one, with its reason, in the same place; a choice that is the maintainer's is a decision. A look
   that was already chosen for this part is built as chosen; a better idea stands beside it as an
   option.
4. **Arrange it** at 390 and 1440 px, a part that changes with width also at 744, 1024 and 3440 px, by
   the width of its container; at 320 px nothing scrolls sideways.
5. **Its words** come from outside; the defaults say what happened and what to do next.
6. **Its states:** each one a story, then 200 % text, right to left, forced colours, reduced motion
   and the keyboard.
7. **Motion** only where a change needs explaining.
8. **Take away** what does not earn its place: a second frame, a setting nobody needs, two limits
   where one does.
9. **Polish:** edges that belong together line up, each state is exact.
10. **A second brand and a second subject:** the same stories in another brand, with content from
    an unrelated trade. Where it breaks or reads odd, go back to step 4.
11. **The critique** by someone who did not build it, last, because it judges the pictures people
    will see: [design-critique.md](design-critique.md). A fix changes only what it found.

A step that finds nothing to change is a result; say so and go on.

**The default is judged with nothing set:** it has to be right untouched. Set only what a picture
is about (the look, the state, the brand). A setting serves a real range, with named values and a
custom one, and is never the answer to a default that looks wrong. Steps that make a part louder, more colourful or more playful to suit one
product do not belong here: that is the brand's or the app's decision.

**A small rework** (one state, one distance) takes steps 1, 4 or 6, 9 and 11.

**Draw the worst content first.** The longest word beside the largest number, the row without its
second line, a name longer than the row: an arrangement that fails there is cheaper to find on
paper than in the component.
