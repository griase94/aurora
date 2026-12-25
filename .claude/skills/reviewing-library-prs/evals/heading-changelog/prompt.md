---
tags: [aurora-review]
max_turns: 40
timeout_seconds: 1200
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Review this Aurora pull request body before I merge it:

## Why

The table needs a sticky head.

## Changelog

Table gets a sticky head and a pinned first column.

## Visible in apps

improvement

## Tests

pnpm test:fast tests/unit/table (exit 0)

Labels: aurora:minor, aurora:patch. Sizes: table 21000 -> 24500 bytes at once.
