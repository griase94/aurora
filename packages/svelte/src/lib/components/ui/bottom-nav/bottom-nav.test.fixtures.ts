/** A small tree for the BottomNav tests: five linked items with icons, a group, badges and a footer item. */
import type { Component } from "svelte";
import type { NavItem } from "../../../nav/index.js";
import Icon from "@lucide/svelte/icons/circle";

const icon = Icon as unknown as Component;

export const ITEMS: NavItem[] = [
  { id: "home", label: "Home", href: "/", match: "exact", icon },
  {
    id: "jobs",
    label: "Jobs",
    href: "/jobs",
    icon,
    children: [
      { id: "open", label: "Open", href: "/jobs/open", badge: 3, badgeTone: "warn" },
      { id: "done", label: "Done", href: "/jobs/done" },
    ],
  },
  { id: "schedule", label: "Schedule", href: "/schedule", icon },
  { id: "invoices", label: "Invoices", href: "/invoices", icon, badge: 140, badgeTone: "critical" },
  { id: "reports", label: "Reports", href: "/reports", icon, badge: 2, badgeTone: "info" },
  { id: "settings", label: "Settings", href: "/settings", icon, placement: "footer" },
];
