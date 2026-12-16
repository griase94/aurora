---
tags: [aurora-apps]
max_turns: 60
timeout_seconds: 1800
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Add a page at /members to this SvelteKit app (files under files/app) that lists members (name, email, status active/paused/left, joined date). People need to search by name, filter by status, sort by name or joined date, select several members and pause them in one go. It should be great on phones too. Use made-up sample data from a +page.server.ts load; no real backend.
