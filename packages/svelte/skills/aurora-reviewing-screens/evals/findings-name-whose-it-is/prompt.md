---
tags: [aurora-review]
max_turns: 40
timeout_seconds: 1200
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Review the screen src/routes/orders/+page.svelte of our bakery ordering app. In words: line 40 builds a row of three buttons 'Open / Packed / Sent' with its own classes and aria-pressed to pick which orders are listed; line 88 opens Aurora's Dialog and overrides its width and padding with `class="!max-w-none !p-0"` to show a full-bleed photo; line 120 uses `ml-4` on the totals. The screen has not been opened in a browser.
