<script lang="ts">
  import { Button } from "@aurora/svelte/button";
  import { Result } from "@aurora/svelte/result";
</script>

<Result title="Expense submitted" headingLevel={2} focusTitle>
  We’ll check it this week and write to you.
  {#snippet actions()}
    <Button href="/expenses">Back to expenses</Button>
    <Button variant="ghost" href="/expenses/new">Submit another</Button>
  {/snippet}
</Result>
