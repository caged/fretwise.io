<svelte:options namespace="svg" />

<script>
  /** The tint behind the bar that is playing. */
  let { x, width, height } = $props();
</script>

<rect class="now" x={x + 1} y="2" width={width - 2} height={height - 4} rx="8" />

<style>
  .now {
    fill: var(--accent-soft);
  }
</style>
