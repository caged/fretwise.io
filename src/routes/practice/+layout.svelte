<script>
  /** Every practice page sits under the routine bar while a routine is running. */
  import { page } from "$app/state";
  import RoutineBar from "$lib/practice/routine/RoutineBar.svelte";

  let { children } = $props();
</script>

{#if !page.url.pathname.startsWith("/practice/routine")}
  <RoutineBar />
{/if}
{@render children()}
