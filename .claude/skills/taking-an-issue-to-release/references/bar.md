# The bar

What a component has to hold before it ships. The charter (`packages/svelte/CHARTER.md`) is
checked by a tool; this page is what a person checks by looking. Where a line has a rule id,
the charter has the wording and the example.

## It convinces at first look

- **One accent, the rest calm.** The primary action carries the weight of the screen; nothing
  else competes with it. A second loud thing on a component is a defect.
- **Hierarchy before boxes.** Order comes from spacing, type size and weight first, a surface
  second, a border last. Borders are quiet and never nested: a bordered thing inside a
  bordered thing is redrawn.
- **Space is used fully and evenly.** Nothing cut off, cramped or floating in a void; text and
  controls sit on shared edges.
- **It looks finished in its worst state**, not only in the specimen's best one: the longest
  label, the empty list, the error.

## It belongs to no single app

- Every word, icon, number and unit comes from a prop, a snippet or the locale (C-MSG-1,
  C-I18N-1). Try it with made-up content from two unrelated domains; if one reads wrong, the
  component knows too much.
- A second brand (other accent, other radius, other font) leaves it intact (R-THEME-1).
- A behaviour with a range offers named values plus a custom one, settable per app and per use.

## Every state is designed

Default, hover, focus-visible, active, disabled, invalid, loading, empty, long content,
overflow. For each: Light and Dark, at 390 and 1440 px. A state the component cannot be in is
struck from the list with the reason, not skipped.

## It holds at every width

- From 320 to 1920 px, a page-level part to 3440 px, through container queries (C-RESP-1), no
  sideways scroll at 320 px.
- The phone layout is a layout of its own, not the desktop one squeezed: targets of 44 px
  under a coarse pointer, nothing reachable by hover alone, the main action within reach.
- Very wide screens use their width: more columns or more context, never a narrow column in
  an empty field.
- Start and end, not left and right (C-RTL-1).

## It moves only with a reason

Durations from the motion tokens (C-MOTION-1). Reduced motion fades and nothing loops
(R-MOTION-1). Forced colours keep focus and state visible.

## Pinned parts stand still

A pinned bar or sticky head is opaque and flush; no content shows through or above it, and it
does not move at the end of the scroll (R-PINNED-1).

## It works without a mouse and without sight

The keyboard model of its APG pattern, written on the page and proved in a `Keyboard` story
(R-KEYBOARD-1). Name, role and state are right in the browser; axe passing is the start, not
the proof.

## Someone can choose it

The page's "When to use" says when, when not, what instead, what to ask first and what else
people call it, in words a stranger to the library understands. If the part is one of several
for the same job, the difference to each sibling is stated, with the number where there is one.

## It pays its way

An entry that grows by more than a tenth has its reason in the pull request.
