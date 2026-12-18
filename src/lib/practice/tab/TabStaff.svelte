<svelte:options namespace="svg" />

<script>
  /**
   * The strings, TAB letters and bar lines of a line of tab. Draw it first
   * inside the tab's <svg>; notes and marks go on top.
   */
  import { STRINGS, GAP, LEFT, bottomOf } from "./staff.js";

  let { top, right, barlines = [] } = $props();
</script>

{#each Array(STRINGS) as _, s (s)}
  <line class="string" x1={LEFT} y1={top + s * GAP} x2={right} y2={top + s * GAP} />
{/each}
{#each ["T", "A", "B"] as letter, k (letter)}
  <text class="tab-letter" x="14" y={top + 22 + k * 20}>{letter}</text>
{/each}
{#each barlines as x, i (i)}
  <line class="barline" x1={x} y1={top} x2={x} y2={bottomOf(top)} />
{/each}

<style>
  .string {
    stroke: var(--line-strong);
    stroke-width: 1;
  }

  .barline {
    stroke: var(--line-control);
    stroke-width: 1;
  }

  .tab-letter {
    fill: var(--ink-muted);
    font-family: var(--font-display);
    font-size: 13px;
    font-weight: 600;
    text-anchor: middle;
  }
</style>
