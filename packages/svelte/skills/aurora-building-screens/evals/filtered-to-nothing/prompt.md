---
tags: [aurora-apps]
max_turns: 40
timeout_seconds: 1200
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

The entries list in files/app/src/routes/entries/+page.svelte shows a blank area when the search matches nothing. Show a proper message there, and make the search survive a reload.
