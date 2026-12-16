---
tags: [aurora-apps]
max_turns: 40
timeout_seconds: 1200
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

In this SvelteKit app (files under files/app), add an "Edit entry" dialog to src/routes/entries/+page.svelte: it edits the entry's date and a note, saves through the page's form action, and tells the person whether it worked. It must work well on phones.
