<svelte:options namespace="svg" />

<script>
  /** The playhead: a line down the tab with a small cap on top. */
  let { x, height } = $props();
</script>

<line class="playhead" x1={x} y1="6" x2={x} y2={height - 6} />
<path class="playhead-cap" d="M{x - 5} 4h10l-5 6z" />

<style>
  .playhead {
    stroke: var(--accent);
    stroke-width: 2;
  }

  .playhead-cap {
    fill: var(--accent);
  }
</style>
