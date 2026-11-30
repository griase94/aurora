/**
 * Aurora's consumer fixtures and the port each one's preview serves
 * on: EXAMPLES_PORT and the two after it (6446 by default).
 */
const BASE = Number(process.env["EXAMPLES_PORT"] ?? 6446);

export const FIXTURES = {
  sveltekit: BASE,
  vite: BASE + 1,
  hostile: BASE + 2,
} as const;

export type Fixture = keyof typeof FIXTURES;

export const fixtureUrl = (name: Fixture) =>
  `http://127.0.0.1:${FIXTURES[name]}/`;
