<script lang="ts">
  import { SideNav } from "@aurora/svelte/side-nav";
  import type { NavItem } from "@aurora/svelte/nav";
  import LayoutDashboard from "@lucide/svelte/icons/layout-dashboard";
  import BriefcaseBusiness from "@lucide/svelte/icons/briefcase-business";
  import Receipt from "@lucide/svelte/icons/receipt";
  import Settings from "@lucide/svelte/icons/settings";

  const items: NavItem[] = [
    { id: "dashboard", label: "Dashboard", href: "/", match: "exact", icon: LayoutDashboard },
    {
      id: "jobs",
      label: "Jobs",
      href: "/jobs",
      icon: BriefcaseBusiness,
      children: [
        { id: "open", label: "Open", href: "/jobs/open" },
        { id: "done", label: "Done", href: "/jobs/done" },
      ],
    },
    { id: "invoices", label: "Invoices", href: "/invoices", icon: Receipt, badge: 3, badgeTone: "critical", badgeLabel: "3 overdue" },
    { id: "settings", label: "Settings", href: "/settings", icon: Settings, placement: "footer" },
  ];
</script>

<div class="w-64">
  <SideNav {items} />
</div>
