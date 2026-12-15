import type { Component } from "svelte";
import type { NavItem } from "./types.js";

/** A stand-in icon: the model never renders it. */
export const icon = (() => {}) as unknown as Component;

/** A small field-service navigation used by the tests. */
export function appTree(): NavItem[] {
  return [
    { id: "dashboard", label: "Dashboard", href: "/", match: "exact", icon },
    {
      id: "jobs",
      label: "Jobs",
      href: "/jobs",
      icon,
      badge: 2,
      children: [
        { id: "open", label: "Open", href: "/jobs/open", badge: 3 },
        { id: "scheduled", label: "Scheduled", href: "/jobs/scheduled" },
      ],
    },
    { id: "schedule", label: "Schedule", href: "/schedule", icon },
    { id: "customers", label: "Customers", href: "/customers", icon },
    { id: "invoices", label: "Invoices", href: "/invoices", icon },
    {
      id: "reports",
      label: "Reports",
      href: "/reports",
      icon,
      children: [{ id: "revenue", label: "Revenue", href: "/reports/revenue" }],
    },
    {
      id: "settings",
      label: "Settings",
      href: "/settings",
      icon,
      placement: "footer",
    },
  ];
}
