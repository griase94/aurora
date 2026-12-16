# Toasts, and behaviour with a range

## Which tone

`toast` from `@aurora/svelte/toast` (the old `sonner` entry is deprecated):
`toast(msg)`, `toast.info`, `toast.success`, `toast.warn`, `toast.critical`, `toast.loading`,
`toast.promise(p, { loading, success, critical })`, `undoToast(msg, { onUndo })`.

| What happened                                                                                     | Call                                                                                         | Lifetime                                             |
| ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Something the person did worked ("Saved")                                                         | `toast.success`                                                                              | closes itself                                        |
| Neutral news ("3 new entries")                                                                    | `toast` / `toast.info`                                                                       | closes itself                                        |
| Something worked with a caveat they should know                                                   | `toast.warn`                                                                                 | closes itself, longer                                |
| A failure the person did not cause and must know about (server down, payment rejected, sync lost) | `toast.critical`                                                                             | stays until closed                                   |
| The person's own input was refused (a missing choice, a value out of range, a locked record)      | NOT a toast: the field's `error`, `FormFooter`'s `nonFieldError`, or a `Callout` in the form | stays where the input is                             |
| A short refusal that has no field (a click on a locked row)                                       | `toast.warn`, or `toast.critical` with a lifetime                                            | closes itself                                        |
| A destructive action that can be taken back                                                       | `undoToast`                                                                                  | closes after its undo window                         |
| A toast with an action button                                                                     | any tone with `action: { label, onAction }`                                                  | stays until closed, unless the call gives a lifetime |

`critical` never closes by itself: use it only for what the person must acknowledge. Feedback
on their own input that stays on screen forever covers the screen's controls.

## Lifetime

Today the library takes `duration` in milliseconds per call, with defaults per tone (info and
success about 8 s, warn about 12 s, critical never). An app that needs another lifetime for a
class of toasts defines ONE named constant (`const FEEDBACK_TOAST_MS = 12_000`) and uses it at
every such call, so the value changes in one place.

**Named lifetimes are coming:** the library is adding `duration: "off" | "short" | "long" |
<ms>`, app-wide values per tone, and a timer that pauses on hover, focus and a hidden page.
Once the app's pinned version has it (its release notes say so), replace the constant with the
named value. This is the library's general rule for any behaviour with a range (a lifetime, a
delay, a density, a threshold): a few named values with good defaults, a custom value
accepted, settable once per app and per use. Take a named value first; a custom number gets a
comment saying why.

## Placement

One `Toaster` at the app root. It sits at the logical `bottom-end` by default; on a phone it
must clear a bottom bar: set `--au-toast-inset` on the root to the bar's height instead of
moving toasts by hand.

## Worked example

```ts
import { toast } from "@aurora/svelte/toast";

const FEEDBACK_TOAST_MS = 12_000; // refusals of the person's own action close themselves

async function save() {
  const res = await fetch("/api/entries", { method: "POST", body });
  if (res.ok) return toast.success("Saved");
  if (res.status === 409)
    return toast.warn("This entry is locked", {
      duration: FEEDBACK_TOAST_MS,
    });
  toast.critical("Saving failed. Your entry is kept; try again.");
}
```
