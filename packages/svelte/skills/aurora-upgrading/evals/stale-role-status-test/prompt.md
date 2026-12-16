---
tags: [aurora-apps]
max_turns: 40
timeout_seconds: 1200
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

After bumping Aurora from 0.6.0 to 0.8.0, tests/unit/entries-empty.test.ts fails: it expects role="status" on the "no matching entries" message. Fix it.
