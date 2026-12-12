<svelte:options namespace="svg" />

<script>
  /** A chord name over a bar; the playing bar's name takes the accent. */
  let { x, y = 24, name, now = false } = $props();
</script>

<text class="chord" class:is-now={now} {x} {y}>{name}</text>

<style>
  .chord {
    fill: var(--ink);
    font-family: var(--font-display);
    font-size: 17px;
    font-weight: 600;
  }

  .chord.is-now {
    fill: var(--accent-ink);
  }
</style>
