<script lang="ts">
  import { Progress, type ProgressStatus } from "@aurora/svelte/progress";

  // From your upload: null until its size is known.
  let sent = $state<number | null>(40);
  let status = $state<ProgressStatus>("running");

  function upload() {
    sent = null;
    status = "running";
  }
</script>

<div class="max-w-md">
  <Progress label="Uploading receipt.pdf" value={sent} state={status} onRetry={upload} />
</div>
