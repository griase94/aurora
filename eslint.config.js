import js from "@eslint/js";
import ts from "typescript-eslint";
import svelte from "eslint-plugin-svelte";
import prettier from "eslint-config-prettier";
import globals from "globals";
import {
  CORE_ROOTS,
  coreBoundaryPlugin,
} from "./scripts/lint/core-boundary.mjs";

// Aurora's lint config: the workspace scripts, the packages, the docs app and
// the examples. Flat config REPLACES a rule's options when a later entry sets
// the same rule, so every `no-restricted-imports` block repeats the shared
// lists it needs.

const auroraPlugin = { rules: { ...coreBoundaryPlugin.rules } };

const RESTRICTED_PATHS = [
  {
    // The barrel re-exports the whole icon set, so one named import drags all
    // of it into the chunk. `@lucide/svelte/icons/<kebab-name>` stays allowed.
    name: "@lucide/svelte",
    message:
      "Import the icon directly (@lucide/svelte/icons/<kebab-name>): the barrel pulls the whole icon set into the chunk.",
  },
];

// The docs app and the examples raise toasts through the facade; the
// dependency behind it stays hidden, so it cannot come back there.
const NO_SONNER = {
  name: "svelte-sonner",
  message:
    "Import toasts from @aurora/svelte/toast: svelte-sonner is an internal dependency of Aurora.",
};

// ui/** reads the URL and navigates through the AuroraContext router: core
// imports no `$app/*`, and not the SvelteKit adapter that does
// (`packages/svelte/src/lib/sveltekit.ts`, the `sveltekit` entry).
// tests/unit/aurora-core-no-app-imports.test.ts is the gate over every core
// folder; this rule is the early word in the editor.
const UI_ROUTER_PATTERNS = [
  {
    group: [
      "$app",
      "$app/*",
      "**/sveltekit",
      "**/sveltekit.js",
      "**/sveltekit.ts",
    ],
    message:
      "Aurora core imports no $app: read the URL and navigate through useAurora().router (components/ui/_shared/aurora-context.ts).",
  },
];

// The Atlas (apps/docs/src/lib/kit/showcase) and the kit sandbox are their own
// Vite apps: a package file that imports the shell, the sandbox's $app
// stand-ins or a `*.showcase.svelte` specimen would ship the showroom.
const ATLAS_FENCE = [
  {
    group: [
      "**/kit/showcase",
      "**/kit/showcase/**",
      "**/kit/sandbox",
      "**/kit/sandbox/**",
      "**/*.showcase.svelte",
      // The alias specimens use for the contract and demo helpers.
      "$atlas",
      "$atlas/*",
    ],
    message:
      "The Atlas and the kit sandbox are not part of the packages: package code never imports them.",
  },
];

// The Handbook is a PUBLIC site: a story invents its own data.
const KIT_SITE_PATTERNS = [
  {
    group: ["**/tests/fixtures/**", "**/scripts/seed*"],
    message:
      "The Handbook is published. A story invents its own data (fabricated names): it never imports fixtures or seed data.",
  },
];

// Token guards: class strings in the kit that bypass the token layer. Each
// pattern is matched in plain strings, template literals and static Svelte
// attribute values. A `/` cannot appear inside an esquery regex, so `\x2F`
// stands for it.
const TOKEN_GUARDS = [
  [
    String.raw`\btext-\[\d+(\.\d+)?px\]`,
    "Use a type role (text-micro, text-meta, text-body, text-lead, text-title-s, text-title, text-display, text-figure-*) instead of text-[Npx].",
  ],
  [
    String.raw`\brounded(-[a-z]+)?-\[\d+(\.\d+)?px\]`,
    "Use a radius role (rounded-inner, rounded-control, rounded-surface, rounded-stage, rounded-nested) instead of rounded-[Npx].",
  ],
  [
    String.raw`(^|[\s:'"\x60])outline-none\b`,
    "outline-none hides the keyboard focus outline. Use focus-visible:focus-ring (focus-ring-inset inside a scroller); a resting element needs no outline utility at all.",
  ],
  [
    String.raw`(^|[\s'"\x60])outline-hidden\b`,
    "An unscoped outline-hidden is a transparent outline that forced-colours mode paints visible, so it frames the element at rest. Drop it: focus-visible:focus-ring draws focus.",
  ],
  [
    String.raw`\bfocus(-visible|-within)?:ring-([1-9]|\[|[a-z])|\bring-offset-`,
    "Keyboard focus is the focus-ring outline (2px --ring, 2px gap), which forced colours keep and box-shadow rings lose. Use focus-visible:focus-ring, or focus-ring-inset inside a scroller.",
  ],
  [
    String.raw`\b(text|bg|border)-(emerald|rose|amber|slate|red|green)-\d+`,
    "Raw palette colour. Use a role token (severity, positive, ink, money, sphere).",
  ],
  [
    String.raw`\bbg-(severity|destructive|primary|type|sphere)-[\w-]+\x2F\d+`,
    "An alpha step on a role fill mixes with whatever is behind it. Use the role's -tint token.",
  ],
  [
    String.raw`(^|[\s:'"\x60])text-primary($|[\s'"\x60])`,
    "--primary is the AA fill behind white and fails AA as text in Dark. Use text-primary-text.",
  ],
  [
    String.raw`cubic-bezier\(|\bduration-(\d+|\[)`,
    "Raw motion value. Use the ladder: duration-(--dur-fast) and ease-(--ease-out), or a motion utility.",
  ],
  [
    String.raw`var\(--(dur|ease)-[\w-]+,\s*[^)\s]`,
    "The motion ladder is declared on :root; drop the literal fallback from var(--dur-*/--ease-*).",
  ],
  [
    String.raw`\bfont-\[\d+\]`,
    "Four weights only (400/500/600/700): use font-normal, font-medium, font-semibold or font-bold.",
  ],
  [
    String.raw`(^|[\s:'"\x60])text-(type-ausgabe|\(--type-ausgabe\))($|[\s'"\x60])`,
    "text-type-ausgabe is the deprecated expense mark. Text (an amount, a label): text-money-expense-text, which holds 4.5:1. An icon or dot: text-money-expense.",
  ],
];

// SVG text bypasses the Tailwind weight ladder, so the attribute is guarded
// on its own: a chart label renders at the same four weights as HTML text.
const SVG_WEIGHT_GUARDS = ["SvelteLiteral", "Literal"].map((node) => ({
  selector: `SvelteAttribute[key.name='font-weight'] ${node}[value=/^(?!(400|500|600|700)$)/]`,
  message:
    "Four weights only: an SVG font-weight is 400, 500, 600 or 700, like the Tailwind ladder.",
}));

const TOKEN_GUARD_SELECTORS = TOKEN_GUARDS.flatMap(([pattern, message]) =>
  ["Literal", "TemplateElement", "SvelteLiteral"].map((node) => ({
    selector:
      node === "TemplateElement"
        ? `TemplateElement[value.raw=/${pattern}/]`
        : `${node}[value=/${pattern}/]`,
    message,
  })),
);

export default [
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/build/**",
      "**/.svelte-kit/**",
      "coverage/**",
      "storybook-static/",
      "apps/docs/storybook-static/",
      "playwright-report/",
      "test-results/",
      ".claude/",
      "packages/svelte/skills/*/evals/",
      // files of apps outside this workspace, linted by no config of ours
      "tests/agent-tasks/app/",
      "tests/agent-tasks/solutions/",
      "*.local.mjs",
      "*.local.mts",
      // A design tool's local cache.
      "**/.impeccable/",
    ],
  },
  js.configs.recommended,
  ...ts.configs.recommended,
  ...svelte.configs["flat/recommended"],
  prettier,
  ...svelte.configs["flat/prettier"],
  {
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
    },
  },
  {
    files: ["**/*.svelte"],
    languageOptions: { parserOptions: { parser: ts.parser } },
  },
  // Rune modules (`*.svelte.ts`): the svelte parser reads the runes, the
  // TypeScript parser the types inside them.
  {
    files: [
      "apps/docs/src/lib/kit/**/*.svelte.ts",
      "packages/svelte/src/**/*.svelte.ts",
    ],
    languageOptions: { parserOptions: { parser: ts.parser } },
  },
  // The Atlas's build-time constants (vite `define`), declared in its env.d.ts.
  {
    files: ["apps/docs/src/lib/kit/showcase/**"],
    languageOptions: {
      globals: { __SC_SINGLE__: "readonly", __SC_HANDBOOK__: "readonly" },
    },
  },
  {
    files: ["packages/*/src/**/*.ts", "packages/*/src/**/*.svelte"],
    ignores: ["packages/*/src/**/*.test.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        { paths: RESTRICTED_PATHS, patterns: ATLAS_FENCE },
      ],
    },
  },
  {
    files: [
      "packages/svelte/src/lib/components/ui/**/*.ts",
      "packages/svelte/src/lib/components/ui/**/*.svelte",
    ],
    ignores: ["packages/*/src/**/*.test.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: RESTRICTED_PATHS,
          patterns: [...UI_ROUTER_PATTERNS, ...ATLAS_FENCE],
        },
      ],
    },
  },
  // The Aurora core boundary: a shipped core file imports only core and
  // packages. Definitions: scripts/lint/core-boundary.mjs; still-allowed
  // edges: tests/unit/core-boundary.allowlist.json.
  {
    files: CORE_ROOTS.map((r) =>
      /\.\w+$/.test(r) ? r : `${r}/**/*.{ts,svelte}`,
    ),
    plugins: { aurora: auroraPlugin },
    rules: { "aurora/core-boundary": "error" },
  },
  {
    files: ["apps/docs/**/*.{ts,svelte}", "examples/**/*.{ts,svelte}"],
    rules: {
      "no-restricted-imports": [
        "error",
        { paths: [...RESTRICTED_PATHS, NO_SONNER] },
      ],
    },
  },
  // The Handbook's own files and every story or specimen, LAST so it repeats
  // the earlier lists rather than losing them. The Handbook is a static
  // Storybook with no SvelteKit router, so `resolve()` does not apply.
  {
    files: [
      "**/*.stories.svelte",
      "**/*.showcase.svelte",
      "apps/docs/src/lib/kit/**/*.ts",
      "apps/docs/src/lib/kit/**/*.svelte",
    ],
    rules: {
      "svelte/no-navigation-without-resolve": "off",
      "no-restricted-imports": [
        "error",
        {
          paths: [...RESTRICTED_PATHS, NO_SONNER],
          patterns: KIT_SITE_PATTERNS,
        },
      ],
    },
  },
  // Token guards, after every other block so nothing replaces the rule's
  // options for these files; stories and tests excluded.
  {
    files: ["packages/svelte/src/lib/components/ui/**/*.{ts,svelte}"],
    ignores: ["**/*.test.ts", "**/*.stories.svelte", "**/*.test.svelte"],
    rules: {
      "no-restricted-syntax": [
        "warn",
        ...TOKEN_GUARD_SELECTORS,
        ...SVG_WEIGHT_GUARDS,
      ],
    },
  },
  // The Atlas chrome writes an edge space as {" "} on purpose.
  {
    files: ["apps/docs/src/lib/kit/showcase/**/*.svelte"],
    rules: { "svelte/no-useless-mustaches": "off" },
  },
];
