/**
 * Product tokens the package still carries under their old names.
 *
 * Money types, a membership-fee ladder, the four bookkeeping spheres and the
 * A4 paper belong to the first consuming app, not to a component library.
 * They stay here, deprecated, for as long as a kit component, story or
 * specimen still reads one; they have no `--au-` name and are not part of
 * `core.css`. An app that owns such tokens declares them under its own
 * prefix and points these names at them.
 */
import type { TokenDef, TokenType } from "./types.js";

type Extra = Partial<Pick<TokenDef, "dark" | "type">>;

function product(
  group: string,
  name: string,
  light: string,
  description: string,
  extra: Extra = {},
): TokenDef {
  const type: TokenType = extra.type ?? "color";
  return {
    name,
    tier: "product",
    owner: "core",
    type,
    group,
    light,
    ...(extra.dark === undefined ? {} : { dark: extra.dark }),
    description,
  };
}

const moneyTint = (source: string) =>
  `color-mix(in oklab, var(--${source}) var(--tint-mix-money), var(--au-tint-ground))`;
const tint = (source: string) =>
  `color-mix(in oklab, var(--${source}) var(--au-tint-mix), var(--au-tint-ground))`;

const SPHERES = [
  ["ideeller", "#0092b1", "#72dee8", "petrol"],
  ["zweckbetrieb", "#383b8e", "#666fce", "indigo"],
  ["vermoegen", "#c07250", "#feb38d", "terracotta"],
  ["wirtschaftlich", "#615e01", "#95a238", "olive"],
] as const;

export const PRODUCT_TOKENS: readonly TokenDef[] = [
  product(
    "Money types",
    "tint-mix-money",
    "10%",
    "share of a money tone in its tint (Light 10 %, Dark 18 %)",
    { type: "percentage", dark: "18%" },
  ),
  product(
    "Money types",
    "money-expense",
    "#b1407b",
    "the expense mark and chart series",
    {
      dark: "#e87bba",
    },
  ),
  product(
    "Money types",
    "money-expense-text",
    "color-mix(in oklch, var(--money-expense), #000 12%)",
    "expense amounts as text",
    { dark: "var(--money-expense)" },
  ),
  product(
    "Money types",
    "money-expense-tint",
    moneyTint("money-expense"),
    "expense tint",
  ),
  product(
    "Money types",
    "money-expense-fill",
    "#a64d79",
    "white-label expense fill, both modes",
  ),
  product(
    "Money types",
    "type-ausgabe",
    "var(--money-expense)",
    "@deprecated alias of --money-expense",
  ),
  product(
    "Money types",
    "type-ausgabe-tint",
    "var(--money-expense-tint)",
    "@deprecated alias of --money-expense-tint",
  ),
  product(
    "Money types",
    "ausgabe-text",
    "var(--money-expense-text)",
    "@deprecated alias of --money-expense-text",
  ),
  product(
    "Money types",
    "cta-ausgabe",
    "var(--money-expense-fill)",
    "@deprecated alias of --money-expense-fill",
  ),
  product(
    "Money types",
    "type-einnahme",
    "#1f9e76",
    "the income mark and chart series: a step lighter than the status green",
    { dark: "#4dd3a5" },
  ),
  product(
    "Money types",
    "type-einnahme-tint",
    moneyTint("type-einnahme"),
    "income tint",
  ),
  product(
    "Money types",
    "einnahme-text",
    "color-mix(in oklch, var(--type-einnahme), #000 22%)",
    "income amounts as text",
    { dark: "var(--type-einnahme)" },
  ),
  product(
    "Money types",
    "type-spende",
    "#7c3aed",
    "the donation mark and chart series",
    {
      dark: "#a78bfa",
    },
  ),
  product(
    "Money types",
    "type-spende-tint",
    moneyTint("type-spende"),
    "donation tint",
  ),
  product(
    "Money types",
    "spende-text",
    "color-mix(in oklch, var(--type-spende), #000 8%)",
    "donation amounts as text",
    { dark: "var(--type-spende)" },
  ),
  product(
    "Money types",
    "cta-spende",
    "#7c3aed",
    "white-label donation fill, both modes",
  ),
  product(
    "Money types",
    "color-type-ausgabe",
    "var(--money-expense)",
    "old helper name",
  ),
  product(
    "Money types",
    "color-type-ausgabe-tint",
    "var(--money-expense-tint)",
    "old helper name",
  ),
  product(
    "Money types",
    "color-type-einnahme",
    "var(--type-einnahme)",
    "old helper name",
  ),
  product(
    "Money types",
    "color-type-einnahme-tint",
    "var(--type-einnahme-tint)",
    "old helper name",
  ),
  product(
    "Money types",
    "color-type-spende",
    "var(--type-spende)",
    "old helper name",
  ),
  product(
    "Money types",
    "color-type-spende-tint",
    "var(--type-spende-tint)",
    "old helper name",
  ),

  // ── Fee status ladder ──
  product("Fee status", "st-paid", "var(--type-einnahme)", "paid fee mark"),
  product(
    "Fee status",
    "st-paid-ink",
    "var(--au-success-text)",
    "@deprecated alias of --positive-text",
  ),
  product("Fee status", "st-open", "var(--au-open-mark)", "open fee mark"),
  product("Fee status", "st-open-ink", "var(--au-ink-3)", "open fee text"),
  product(
    "Fee status",
    "st-over",
    "var(--au-critical-fill)",
    "overdue fee mark",
  ),
  product(
    "Fee status",
    "st-over-ink",
    "var(--au-critical-text)",
    "overdue fee text",
  ),
  product("Fee status", "st-exempt", "var(--au-ink-4)", "exempt fee mark"),
  product("Fee status", "st-exempt-ink", "var(--au-ink-3)", "exempt fee text"),
  product(
    "Fee status",
    "dataviz-paid",
    "#9b7fbe",
    "paid share of a progress bar (>= 3:1 on card and hover ground)",
    { dark: "#b9a3e0" },
  ),
  product(
    "Fee status",
    "color-dataviz-paid",
    "var(--dataviz-paid)",
    "old helper name",
  ),

  // ── Spheres: one colour per sphere, chrome and chart alike ──
  ...SPHERES.map(([id, light, dark, hue]) =>
    product(
      "Spheres",
      `dataviz-series-${id}`,
      light,
      `the ${id} series, ${hue}`,
      {
        dark,
      },
    ),
  ),
  product(
    "Spheres",
    "dataviz-series-ideeller-tint",
    tint("dataviz-series-ideeller"),
    "ideeller tint",
  ),
  product(
    "Spheres",
    "dataviz-series-zweckbetrieb-tint",
    tint("dataviz-series-zweckbetrieb"),
    "zweckbetrieb tint",
  ),
  product(
    "Spheres",
    "dataviz-series-vermoegen-tint",
    tint("dataviz-series-vermoegen"),
    "vermoegen tint",
  ),
  product(
    "Spheres",
    "dataviz-series-wirtschaftlich-tint-source",
    "oklch(0.66 0.16 120)",
    "a brighter olive the wirtschaftlich tint mixes from, so it does not read as grey beige; Dark keeps the series",
    { dark: "var(--dataviz-series-wirtschaftlich)" },
  ),
  product(
    "Spheres",
    "dataviz-series-wirtschaftlich-tint",
    tint("dataviz-series-wirtschaftlich-tint-source"),
    "wirtschaftlich tint",
  ),
  ...SPHERES.flatMap(([id]) => [
    product(
      "Spheres",
      `sphere-${id}`,
      `var(--dataviz-series-${id})`,
      `the ${id} sphere`,
    ),
    product(
      "Spheres",
      `sphere-${id}-tint`,
      `var(--dataviz-series-${id}-tint)`,
      `the ${id} sphere tint`,
    ),
  ]),
  ...SPHERES.map(([id]) =>
    product(
      "Spheres",
      `sphere-${id}-ink`,
      `color-mix(in oklch, var(--sphere-${id}), #000 24%)`,
      `badge text on the ${id} tint and running-text accent (4.5:1)`,
      { dark: `color-mix(in oklch, var(--sphere-${id}), #fff 20%)` },
    ),
  ),

  // ── Paper: the A4 preview stays white in both modes ──
  product(
    "Paper",
    "paper",
    "#ffffff",
    "A4 preview ground, white in both modes",
  ),
  product("Paper", "paper-ink-900", "#1a1126", "paper: primary text"),
  product("Paper", "paper-ink-700", "#3a3050", "paper: secondary text"),
  product("Paper", "paper-ink-500", "#6d6481", "paper: meta text"),
  product(
    "Paper",
    "paper-rule-soft",
    "color-mix(in oklch, var(--paper-ink-900) 7%, var(--paper))",
    "paper: soft rule",
  ),
  product(
    "Paper",
    "paper-rule",
    "color-mix(in oklch, var(--paper-ink-900) 14%, var(--paper))",
    "paper: rule",
  ),
  product(
    "Paper",
    "paper-rule-strong",
    "color-mix(in oklch, var(--paper-ink-900) 26%, var(--paper))",
    "paper: strong rule",
  ),
  product("Paper", "paper-accent", "#7c3aed", "paper: donation receipt accent"),
  product("Paper", "paper-accent-tint", "#efeafb", "paper: accent tint"),

  // ── Left-over names ──
  product(
    "Shape",
    "r-stage",
    "24px",
    "@deprecated: use --radius-stage / rounded-stage",
    {
      type: "dimension",
    },
  ),
];
