<script lang="ts">
  import { Breadcrumbs } from "@aurora/svelte/breadcrumbs";
  import { matchNav, navTrailToBreadcrumbs, type NavItem } from "@aurora/svelte/nav";

  const nav: NavItem[] = [
    { id: "customers", label: "Customers", href: "/customers", children: [{ id: "north", label: "North depot", href: "/customers/north" }] },
  ];
  const items = navTrailToBreadcrumbs(matchNav(nav, new URL("https://app.example.test/customers/north")));
</script>

<Breadcrumbs {items} />
