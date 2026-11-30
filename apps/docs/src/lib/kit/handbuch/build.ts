/**
 * Which Handbook this is. The public build (`KIT_PUBLIC=1`, `pnpm site:atlas`,
 * what the world sees) hides maintainer content: usage in the app, rulings
 * and commit history, review findings, coverage filters. The internal build
 * (`pnpm kit:dev`, `pnpm kit:build`, the kit tests) keeps it. `apps/docs/.storybook/main.ts` sets `STORYBOOK_KIT_PUBLIC`.
 */
export const PUBLIC_BUILD: boolean =
  import.meta.env?.["STORYBOOK_KIT_PUBLIC"] === "1";
