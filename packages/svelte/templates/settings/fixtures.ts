import type { ComponentProps } from "svelte";
import type { NavItem } from "@aurora/svelte/nav";
import type { ClaimRules, Rule } from "./claim-rules.js";
import type Settings from "./Settings.svelte";

type Props = ComponentProps<typeof Settings>;

const areas: NavItem[] = [
  {
    id: "organisation",
    label: "Organisation",
    href: "/settings/organisation",
  },
  { id: "members", label: "People and roles", href: "/settings/people" },
  { id: "claims", label: "Claims", href: "/settings/claims" },
  { id: "account", label: "Bank account", href: "/settings/bank-account" },
  { id: "messages", label: "Emails", href: "/settings/emails" },
  { id: "export", label: "Export", href: "/settings/export" },
];

const strict: ClaimRules = {
  receiptRequired: false,
  categoryRequired: true,
  latestAfterDays: 90,
  secondApprovalFromCents: 100_000,
  payoutDay: "weekly",
  tellClaimant: true,
  formOpen: true,
};
const loose: ClaimRules = {
  receiptRequired: false,
  categoryRequired: false,
  latestAfterDays: null,
  secondApprovalFromCents: null,
  payoutDay: "monthly",
  tellClaimant: false,
  formOpen: true,
};

/** What a post says about its rule, as a route would read it. */
function read(rule: Rule, post: FormData): Partial<ClaimRules> {
  const value = String(post.get("value"));
  if (rule === "payoutDay")
    return { payoutDay: value as ClaimRules["payoutDay"] };
  if (rule === "latestAfterDays")
    return { latestAfterDays: value === "none" ? null : Number(value) };
  if (rule === "secondApprovalFromCents")
    return {
      secondApprovalFromCents:
        value === "none" ? null : Number(post.get("cents")),
    };
  return { [rule]: value === "on" };
}

/**
 * Props for every state the manifest lists. `demo.go` shows another state in
 * place, the way a form action's answer would: the Atlas has no server.
 */
export function states(demo: {
  go: (state: string) => void;
}): Record<string, Props> {
  /** The rules after a save on this page: every state shows them from then on. */
  let saved: ClaimRules | undefined;
  /** A state with rules of its own; a save goes on to `on` and shows there. */
  const showing = (own: ClaimRules, on: string): Props => ({
    get rules() {
      return saved ?? own;
    },
    areas,
    url: new URL("https://app.example/settings/claims"),
    organisation: "Moss & Lantern",
    waiting: 17,
    formHref: "#claim-form",
    onsave: (rule, event) => {
      event.preventDefault();
      const post = new FormData(event.currentTarget as HTMLFormElement);
      saved = { ...(saved ?? own), ...read(rule, post) };
      demo.go(on);
    },
    onretry: () => demo.go("default"),
  });
  const base = showing(strict, "loose");
  return {
    default: base,
    loose: showing(loose, "default"),
    saving: { ...base, rules: strict, saving: ["receiptRequired"] },
    refused: {
      ...base,
      // It was turned on, and turned back with the answer.
      rules: { ...strict, categoryRequired: false },
      refusal: {
        ok: false,
        rule: "categoryRequired",
        message: "This was not saved: 3\u00a0categories have no account yet.",
        fix: { label: "Give each one an account", href: "#categories" },
      },
    },
    editing: { ...base, rules: strict, edit: "payoutDay" },
    "value-refused": {
      ...base,
      rules: strict,
      refusal: {
        ok: false,
        rule: "secondApprovalFromCents",
        value: "500000",
        message:
          "2\u00a0claims wait for their second approval. Once they have it, the amount can change.",
        fix: { label: "See the 2 claims", href: "#claims" },
      },
    },
    closed: showing({ ...strict, formOpen: false }, "default"),
    "read-only": {
      ...base,
      rules: strict,
      changedBy: ["Wanjiru Pettibone", "Mateus Quillfeather"],
    },
    loading: { ...base, rules: undefined },
    error: {
      ...base,
      rules: undefined,
      problem: {
        title: "The rules did not load",
        description:
          "The connection dropped. The rules themselves stay as they are.",
      },
    },
    long: {
      ...base,
      rules: {
        ...strict,
        latestAfterDays: 1_095,
        secondApprovalFromCents: 128_499_000,
        payoutDay: "monthly",
      },
      organisation:
        "Moss & Lantern Association for Workshops, Repairs and Neighbourhood Learning",
      refusal: {
        ok: false,
        rule: "tellClaimant",
        message:
          "This was not saved: the email account notifications@moss-and-lantern-association.example no longer accepts the password that is stored for it.",
      },
    },
  };
}
