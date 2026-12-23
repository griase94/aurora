# Buttons answer every press and say when they start working

- A screen reader hears "Working…" when `pending` starts on a Button or IconButton that
  was pressed or holds focus. The word is the form family's `pending`; a pack of your own
  needs it.
- Every look but the primary tints while held. Small IconButtons and CloseButtons shrink a
  little more. A DrillLink or QuietAction darkens its label one step and nudges its chevron.
- The `lg` and `xl` Button and IconButton follow the brand's surface radius. The `sm` and
  `md` CloseButton take the inner radius, and an off CloseButton has the ink of other
  off buttons.
- CloseButton now carries `data-button-size="sm"` instead of `"icon-sm"`.
- Under reduced motion IconSwap cross-fades and DrillLink colours fade.
- Find: `grep -rnE "announce\(|icon-sm|\[data-slot=.?close-button" src`.
- Do: drop an announcement of your own that says a pending Button is working. Key a style
  or a test of the close button on `[data-slot="close-button"]`.
- Check by eye: an `lg` or `xl` button in a brand of your own, a dialog's close button on
  hover, and a tap on each kind of button on a phone.
