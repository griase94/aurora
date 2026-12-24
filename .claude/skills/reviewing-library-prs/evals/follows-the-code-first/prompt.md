---
tags: [aurora-review]
max_turns: 40
timeout_seconds: 1200
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Review this pull request. Title: 'Toggletip closes on scroll'. What: 'The bubble closes when the page scrolls, so it never floats away from its mark.' Changelog: 'Toggletip closes on scroll. Visible in apps: improvement. Codemods: none'. Label: aurora:patch. The diff adds to Toggletip.svelte: `$effect(() => { window.addEventListener('scroll', () => (open = false), true); });` and to Toggletip.test.ts a test that renders an open Toggletip, dispatches a scroll event on window and expects the bubble to be gone. A line 'Example: Mrs Weber's booking' is removed from Toggletip.mdx.
