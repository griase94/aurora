---
tags: [aurora-triage]
max_turns: 40
timeout_seconds: 1200
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Triage one open issue; the maintainer is away until tomorrow. It has no headings. Title: 'Toast covers the save button in the top bar'. Body: 'We have an AppShell with a Save button in the top bar's actions, and one Toaster in the root layout with position="top-end". In a window 1280 px wide (Chrome, mouse) the success toast sits on top of the bar and its Save button for about four seconds, so a second save is impossible until it leaves. I expected it to appear below the bar, the way a toast at the bottom stays above a bar there. To see it: save, then try to save again at once. We tried position="bottom-end", which works, but our people look at the top.' Labels: bug. Say what you would put into its triage entry and what happens next.
