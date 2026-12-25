/**
 * The agent index: the files `kit:gen` writes for the Handbook and the site
 * serves at its root as well, where llmstxt.org says an agent looks. The copy
 * (site-compose.ts), the delivery check (check-site.ts) and the Atlas's leak
 * check (check-atlas-public.mjs) read this one list.
 */
export const AGENT_FILES = [
  "llms.txt",
  "llms-full.txt",
  "kit.json",
  "catalog.json",
];
