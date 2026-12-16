/** A small tree that has every kind of item a SideNav draws. */
import type { NavItem } from "../../../nav/index.js";

export const ITEMS: NavItem[] = [
  { id: "home", label: "Home", href: "/", match: "exact" },
  {
    id: "jobs",
    label: "Jobs",
    href: "/jobs",
    children: [
      { id: "open", label: "Open", href: "/jobs/open", badge: 3, badgeTone: "warn" },
      { id: "done", label: "Done", href: "/jobs/done" },
    ],
  },
  {
    id: "people",
    label: "People",
    children: [{ id: "staff", label: "Staff", href: "/people/staff" }],
  },
  {
    id: "money",
    label: "Money",
    kind: "section",
    children: [
      { id: "invoices", label: "Invoices", href: "/invoices", badge: 140, badgeTone: "critical" },
      {
        id: "reports",
        label: "Reports",
        href: "/reports",
        collapsible: false,
        children: [{ id: "yearly", label: "Yearly", href: "/reports/yearly" }],
      },
    ],
  },
  { id: "help", label: "Help", href: "https://help.example.test", external: true, placement: "footer" },
];
