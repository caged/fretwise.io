<script>
  /**
   * A small tab snippet: one column of fret numbers per voicing, for the
   * voicing choices on the setup screen.
   */
  let { voicings = [], label = "" } = $props();

  const WIDTH = 120;
  const COL = 30;
  const TOP = 8;
  const GAP = 9;
  const y = (string) => TOP + (5 - string) * GAP;
  const x = (c) => WIDTH / 2 + (c - (voicings.length - 1) / 2) * COL;
</script>

<svg viewBox="0 0 {WIDTH} 62" role="img" aria-label={label}>
  {#each Array(6) as _, s (s)}
    <line x1="0" y1={TOP + s * GAP} x2={WIDTH} y2={TOP + s * GAP} />
  {/each}
  {#each voicings as voicing, c (c)}
    {#each voicing?.notes ?? [] as note (note.string)}
      <rect x={x(c) - 7} y={y(note.string) - 5} width="14" height="10" />
      <text x={x(c)} y={y(note.string) + 3.5}>{note.fret}</text>
    {/each}
  {/each}
</svg>

<style>
  svg {
    display: block;
    width: 100%;
    max-width: 140px;
    height: auto;
  }

  line {
    stroke: var(--line-strong);
    stroke-width: 1;
  }

  rect {
    fill: var(--surface);
  }

  text {
    fill: var(--ink);
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 500;
    text-anchor: middle;
  }
</style>
