# The app frame keeps its brand, foot and bars still and fades what runs beneath them

- The frame needs Chrome 129, Firefox 133 or Safari 18.4. In older versions the bottom bar and the drawer stand at the end of the page instead of the screen.
- `messages.appShell`: `home` is a function of `{ name }`, and one key `sidebar` replaces `collapseSidebar` and `expandSidebar`. Find: `grep -rnE "collapseSidebar|expandSidebar|appShell:" src`. Do: rename the keys and make `home` a function, `({ name }) => (name ? `${name}, home` : "Home")` in the app's language, so the name on screen stays part of the link's name.
- The home link is 8.25rem wide and the search 24rem, at the end of the bar. Do: a wider brand sets `--au-app-shell-brand-width`; `--au-app-shell-command-width: 36rem` brings the wide search back.
- A selection dock inside the shell keeps clear of the bottom bar and the sidebar. Find: `grep -rnE "selection-dock-bottom|selection-bar-dock-inset-start" src`. Do: remove the two properties where the app sets them on `html` or `body`, because the shell's values win there. On an element inside the shell the app's values still win.
- `navigation="drawer"` with `bottomItems` has no menu button below 40rem: More opens the same drawer.
- `workspace` starts at the icons' edge. Do: remove inline padding of your own from that snippet.
- `focusTrap` passes over elements that are `inert` or not drawn, so Tab can stop at fewer places in a panel of your own.
- An installed app with a `banner`: add `--au-app-shell-safe-top` to the banner's own top padding.
- Tests: More's drawer opens from the inline end, a closed drawer is `inert`, and `aria-busy` on main comes with the pending line, not before it.
- Check: a long navigation scrolled to its end, the drawer on a phone, a list with a selection on a phone, and back from a detail page.
