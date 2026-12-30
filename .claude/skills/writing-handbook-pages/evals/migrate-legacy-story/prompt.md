---
tags: [aurora-docs]
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

packages/svelte/src/lib/components/ui/chip/Chip.stories.svelte is still written the old way, with <Meta> and <Story let:args autodocs>. Bring it to the current Svelte CSF so the Storybook 11 upgrade will not break it. Only the story file; the component's page comes later.
