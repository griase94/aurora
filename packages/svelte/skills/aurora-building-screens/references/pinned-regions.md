# Pinned and sticky regions

A pinned region is anything that stays put while its content scrolls: a sticky page head, a
sticky table head, a pinned first column, a bottom action bar, a selection bar, a sticky
period or scope selector. Modals, toasts and side rails are not pinned regions.

## The rule

The rule is `R-PINNED-1` in the package's `CHARTER.md`; this is what it means for a screen.

1. **Opaque.** The region paints a surface token: `bg-card` (`--au-surface-raised`) for the
   chrome, `bg-background` (`--au-surface`) for the page ground around a floating card. No
   alpha (`bg-background/80`), no `backdrop-blur`, no glass: text scrolling underneath a
   translucent bar is unreadable and looks broken. A person who asks for glass hears that reason first.
   They still want it: build it, and put `aurora-check-ignore pin-translucent: <what they decided>` on the
   line before: the check skips the line, and a reviewer reads what was decided. No answer yet: build it
   opaque and say so in the hand-back.
2. **A clean edge and a fade.** No shadow on the edge content runs under, and no hairline of
   your own; a floating card on an opaque ground may keep its own ring and shadow, since
   nothing runs under it. The content's last stretch fades into the region's colour while
   content is beneath (`data-scrolled`, `data-stuck`), with the library's utilities (see
   "Shared utilities"; from 0.27). An app that wants a line instead says so once for all its
   bars, with `data-aurora-pinned="line"`: leave it where you find it.
3. **Flush with the scroller's true edge.** A sticky element in a padded scroller sticks
   inside the padding: `top: 0` leaves a gap through which rows show. Use
   `top: calc(-1 * <the scroller's padding-top>)` or remove the padding at that edge, so the
   region touches the edge. A second region below the first sticks at the first one's
   measured height, never at a guessed number. A sticky head reserves its 1 px edge at rest,
   so sticking moves no row.
4. **Nothing readable under, over or beside it** within its column. A floating card that
   lets rows show around it breaks this as much as a translucent bar.
5. **It stands still.** A pinned bar keeps one position from the moment it appears until it
   leaves, whatever the scroll position: it is fixed to the window (or the shell's dock
   region), the scroller reserves its height, and it never moves to make room. (A bar that is
   `sticky` inside a container that ends jumps at the scroll end: that is the bug.) A bar on a
   tab bar sits on the tab bar's top as one stacked region, never above a gap.
6. **Focus is never hidden under it.** The scroller gets `scroll-padding` equal to the
   region's height, so a focused field scrolls into view above a bottom bar.
   `use:scrollEdge` and `use:stickyFooter` set this for you.
7. **One per edge on a phone** (two if one is a group head). Pinned regions give way when
   together they would take more than about 40 % of the scroller's height.
8. **A scope selector stays reachable.** On a long page whose content depends on a period or
   scope, the selector is a compact sticky band on phones, or the head of a sticky side column
   on wide screens. The selector shows the scope's status; do not repeat it beside it.

## Parts

| Need                                                                                  | Part                                                                                                                 |
| ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Primary actions of a form or detail page, bottom on phones                            | `StickyActionBar` (`@aurora/svelte/sticky-action-bar`), or `FormFooter` with `sticky` (`@aurora/svelte/form-footer`) |
| Your own bottom bar                                                                   | `class={STICKY_FOOTER}` + `use:stickyFooter` from `@aurora/svelte/form-footer`                                       |
| Know when a sticky element is actually stuck (to square corners, show a denser title) | `use:stuck` from `@aurora/svelte/actions`, then style `data-stuck:`                                                  |
| Mark a scroller's edges while content is beneath                                      | `use:scrollEdge` from `@aurora/svelte/sticky-action-bar` (`data-scrolled`)                                           |
| Bulk actions over a selection                                                         | `SelectionBar` (`@aurora/svelte/selection-bar`), docked by `ListHead`'s `selectionBar`                               |
| Sticky table head, pinned column                                                      | `@aurora/svelte/table` parts (`stickyHead` on `Table.Root`, `pin` on the head and cells of a column)                 |

## Shared utilities

`chrome-pinned` paints the opaque chrome (default `--au-surface-raised`; in a Dialog, Sheet or
Popover the colour of that surface, on Dark too; `--au-pinned-fill` names another one, or the
gradient of the page under it, such as `var(--au-shell-ground)`);
`pinned-fade-above` and `pinned-fade-below` draw the fade over `--au-pinned-fade`, shown while
the host carries `data-scrolled` or `data-stuck`. With `data-aurora-pinned="line"` on the root,
or on any element around a bar, the same classes draw a hairline instead of the fade; add no line
of your own. The library's own bars (`StickyActionBar`,
the sticky `ListHead`, EntityList's column head, the Table's sticky head, the docked
`SelectionBar`) use them; build a new pinned region of your own with them rather than a fade
of your own.

A head that pins right under another bar (a month under a list's title) carries `data-pinned-under`
beside `use:stuck`: while it is stuck the bar above drops its fade, which would lie over the
head's words.

A surface of your own with pinned chrome in it says what it paints, once, on itself:
`--au-pinned-ground` for its colour and, where it wears an elevation shadow, `--au-pinned-lift`
for the step of that level (`var(--elev-4-surface)`).

## Worked example: a sticky head in a padded scroller

```svelte
<script lang="ts">
  import { stuck } from "@aurora/svelte/actions";
</script>

<!-- the scroller pads 1.5rem; the head cancels it so it sits on the true edge. `use:stuck`
     counts the padding itself; an `offset` of your own is measured from the scroller's edge. -->
<main class="overflow-y-auto p-6 [scroll-padding-top:4rem]">
  <!-- chrome-pinned paints the head opaque, here in the page's own colour; the rows fade
       into it (pinned-fade-below) while the head is stuck. No line, no shadow. -->
  <header
    class="chrome-pinned pinned-fade-below sticky -top-6 z-10 -mx-6 px-6 py-3 [--au-pinned-fill:var(--background)]"
    use:stuck
  >
    <h1>Entries</h1>
  </header>
  …
</main>
```
