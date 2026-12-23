# Toggletip no longer makes its row taller on a touch screen

- The info mark keeps its size under a finger; a 44px target lies invisibly around it. Rows
  with a mark are less tall on touch screens, and the bubble opens 6px closer to the mark.
- Find: `grep -rn "<Toggletip" src`.
- Decide: where another control stands within 12px of the mark, pass `touchTarget="box"`; it
  brings the larger box back. For a whole app: `:root { --au-toggletip-touch-box: 44px }`.
- Check: on a phone, tap the mark and the controls beside it.
