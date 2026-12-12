<script>
  /**
   * A pattern of legato tab, in rows that keep the shared tab size
   * (layout.js splits it). Same props as one row: `bars` from buildWorkout,
   * `playhead` as `{ bar, beat }` or null.
   */
  import LegatoTabRow from "./LegatoTabRow.svelte";
  import { splitRows } from "./layout.js";

  let { bars = [], playhead = null, label = "Tab" } = $props();

  const rows = $derived(splitRows(bars));
</script>

<div class="rows">
  {#each rows as row, r (row[0].index)}
    <LegatoTabRow
      bars={row}
      playhead={playhead && row.some((b) => b.index === playhead.bar) ? playhead : null}
      label={rows.length > 1 ? `${label}, row ${r + 1} of ${rows.length}` : label} />
  {/each}
</div>

<style>
  .rows {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
  }
</style>
