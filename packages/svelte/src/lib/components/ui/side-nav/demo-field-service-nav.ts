/**
 * The navigation of a made-up field-service app, for the SideNav and
 * BrandMark pages: jobs, a schedule, customers and invoices. Every label,
 * path and count is invented.
 */
import BriefcaseBusiness from "@lucide/svelte/icons/briefcase-business";
import CalendarDays from "@lucide/svelte/icons/calendar-days";
import ChartColumn from "@lucide/svelte/icons/chart-column";
import CircleQuestionMark from "@lucide/svelte/icons/circle-question-mark";
import LayoutDashboard from "@lucide/svelte/icons/layout-dashboard";
import Receipt from "@lucide/svelte/icons/receipt-euro";
import Settings from "@lucide/svelte/icons/settings";
import Users from "@lucide/svelte/icons/users";
import type { NavItem } from "../../../nav/index.js";
import type { AuroraBrand } from "../context/index.js";

/** The page origin the stories match against. */
export const FIELD_ORIGIN = "https://app.example.test";

/** A URL of the field-service app. */
export const fieldUrl = (path: string): URL => new URL(path, FIELD_ORIGIN);

const JOBS: NavItem = {
  id: "jobs",
  label: "Jobs",
  href: "/jobs",
  icon: BriefcaseBusiness,
  children: [
    {
      id: "jobs-open",
      label: "Open",
      href: "/jobs/open",
      badge: 4,
      badgeTone: "warn",
      badgeLabel: "4 need a technician",
    },
    { id: "jobs-scheduled", label: "Scheduled", href: "/jobs/scheduled" },
    { id: "jobs-done", label: "Done", href: "/jobs/done" },
  ],
};

const FOOTER: NavItem[] = [
  {
    id: "settings",
    label: "Settings",
    href: "/settings",
    icon: Settings,
    placement: "footer",
  },
  {
    id: "help",
    label: "Help",
    href: "https://help.example.test",
    icon: CircleQuestionMark,
    external: true,
    placement: "footer",
  },
];

/** The flat tree: one list, a group, a badge, two footer items. */
export const FIELD_NAV: NavItem[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    href: "/",
    match: "exact",
    icon: LayoutDashboard,
  },
  JOBS,
  { id: "schedule", label: "Schedule", href: "/schedule", icon: CalendarDays },
  {
    id: "customers",
    label: "Customers",
    href: "/customers",
    icon: Users,
    represents: ["/sites"],
  },
  {
    id: "invoices",
    label: "Invoices",
    href: "/invoices",
    icon: Receipt,
    badge: 3,
    badgeTone: "critical",
    badgeLabel: "3 overdue",
  },
  { id: "reports", label: "Reports", href: "/reports", icon: ChartColumn },
  ...FOOTER,
];

/** A small area of the same app, for people who come twice a year: two places and one task. */
export const PORTAL_NAV: NavItem[] = [
  {
    id: "overview",
    label: "Overview",
    href: "/",
    match: "exact",
    icon: LayoutDashboard,
  },
  { id: "expenses", label: "Expenses", href: "/expenses", icon: Receipt },
];

/** A destination whose name is long and has no shorter one, and long names under a parent. */
export const LONG_WORD_NAV: NavItem[] = [
  {
    id: "overview",
    label: "Overview",
    href: "/",
    match: "exact",
    icon: LayoutDashboard,
  },
  {
    id: "subcontractors",
    label: "Subcontractors",
    href: "/subcontractors",
    icon: Users,
    children: [
      {
        id: "sub-insurance",
        label: "Insurance certificates",
        href: "/subcontractors/insurance",
      },
      {
        id: "sub-rates",
        label: "Rates",
        href: "/subcontractors/rates",
        badge: 2,
      },
    ],
  },
  {
    id: "checks",
    label: "Checks",
    href: "/checks",
    icon: BriefcaseBusiness,
    badge: 3,
    badgeTone: "warn",
    badgeLabel: "3 to look at",
  },
  {
    id: "telecom",
    label: "Telecommuni\u00ADcations",
    href: "/telecommunications",
    icon: ChartColumn,
  },
  ...FOOTER,
];

/** The same app in two labelled sections. */
export const FIELD_NAV_SECTIONS: NavItem[] = [
  {
    id: "work",
    label: "Work",
    kind: "section",
    children: [
      {
        id: "dashboard",
        label: "Dashboard",
        href: "/",
        match: "exact",
        icon: LayoutDashboard,
      },
      JOBS,
      {
        id: "schedule",
        label: "Schedule",
        href: "/schedule",
        icon: CalendarDays,
      },
    ],
  },
  {
    id: "money",
    label: "Money",
    kind: "section",
    children: [
      {
        id: "customers",
        label: "Customers",
        href: "/customers",
        icon: Users,
        represents: ["/sites"],
      },
      {
        id: "invoices",
        label: "Invoices",
        href: "/invoices",
        icon: Receipt,
        badge: 3,
        badgeTone: "critical",
        badgeLabel: "3 overdue",
      },
      {
        id: "reports",
        label: "Reports",
        href: "/reports",
        icon: ChartColumn,
        collapsible: false,
        children: [
          { id: "reports-month", label: "This month", href: "/reports/month" },
          { id: "reports-year", label: "This year", href: "/reports/year" },
        ],
      },
    ],
  },
  ...FOOTER,
];

/** Badges in every tone, a capped count, and labels long enough to wrap. */
export const FIELD_NAV_EDGES: NavItem[] = [
  {
    id: "inbox",
    label: "Inbox",
    href: "/inbox",
    icon: LayoutDashboard,
    badge: 128,
    badgeTone: "brand",
  },
  {
    id: "approvals",
    label: "Approvals",
    href: "/approvals",
    icon: BriefcaseBusiness,
    badge: 2,
    badgeTone: "info",
  },
  {
    id: "waiting",
    label: "Waiting on parts",
    href: "/waiting",
    icon: CalendarDays,
    badge: 5,
    badgeTone: "open",
  },
  {
    id: "complete",
    label: "Completed today",
    href: "/complete",
    icon: Users,
    badge: 7,
    badgeTone: "success",
  },
  {
    id: "late",
    label: "Running late",
    href: "/late",
    icon: Receipt,
    badge: 1,
    badgeTone: "warn",
  },
  {
    id: "failed",
    label: "Failed payments",
    href: "/failed",
    icon: ChartColumn,
    badge: 2,
    badgeTone: "critical",
  },
  {
    id: "long",
    label: "Preventive maintenance contracts awaiting renewal",
    href: "/contracts",
    icon: Settings,
    badge: 12,
  },
];

/** The brand of the made-up app, drawn as SVG data so no file is fetched. */
const wordmark = (ink: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="106" height="28" viewBox="0 0 106 28"><rect x="1" y="3" width="22" height="22" rx="7" fill="#7c4dff"/><path d="M8 18l4-8 4 8" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><text x="30" y="20" font-family="Inter,system-ui,sans-serif" font-size="16" font-weight="650" fill="${ink}">Fieldwork</text></svg>`,
  )}`;
const square = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28"><rect x="1" y="1" width="26" height="26" rx="8" fill="#7c4dff"/><path d="M9 19l5-10 5 10" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
)}`;

/** A brand with a Light and a Dark wordmark and a square mark. */
export const FIELD_BRAND: AuroraBrand = {
  name: "Fieldwork",
  logo: {
    light: wordmark("#1d1b26"),
    dark: wordmark("#f4f2fa"),
    mark: square,
    alt: "Fieldwork",
    width: 106,
    height: 28,
    markWidth: 28,
    markHeight: 28,
  },
};

/** A brand without a logo: the monogram stands in. */
export const FIELD_BRAND_PLAIN: AuroraBrand = { name: "Northside Repairs" };
