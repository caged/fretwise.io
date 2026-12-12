<script>
  /**
   * One line of tab: up to four bars, with the chord name over each bar,
   * strum arrows over strummed bars and fret numbers on six light strings.
   * The bar that is playing gets a tint and a playhead.
   *
   * `bars` come from buildSession (session.js). `playhead` is the global bar
   * index and how far into it the music is, in eighth notes
   * (`{ bar, slots }`, slots 0–8), or null.
   */
  import { prettyName } from "../theory.js";
  
  let {
    bars = [],
    playhead = null,
    label = "Tab",
    onseek = undefined,
    fit = false,
  } = $props();

  const LEFT = 34;
  const BAR_W = 276;
  const SLOT_X = 22;
  const SLOT_W = 33.7;
  const TOP = 50;
  const GAP = 15;
  const STRINGS = 6;
  const BOTTOM = TOP + (STRINGS - 1) * GAP;
  /** Height of the drawing: the staff plus a little room under it. */
  const HEIGHT = BOTTOM + 14;

  const width = $derived(LEFT + bars.length * BAR_W + 2);
  const right = $derived(LEFT + bars.length * BAR_W);

  const yFor = (string) => TOP + (STRINGS - 1 - string) * GAP;
  const barX = (i) => LEFT + i * BAR_W;
  const slotX = (i, slot) => barX(i) + SLOT_X + slot * SLOT_W;

  const local = $derived(playhead ? bars.findIndex((b) => b.index === playhead.bar) : -1);
  const playX = $derived(local >= 0 ? slotX(local, 0) + playhead.slots * SLOT_W : null);

</script>

<div class="tab-scroll" class:fit>
<div class="tab-line">
  <svg viewBox="0 0 {width} {HEIGHT}" role="img" aria-label={label} style={fit ? undefined : `max-width: ${(width / 1140) * 100}%`}>
    {#if local >= 0}
      <rect class="now" x={barX(local) + 1} y="2" width={BAR_W - 2} height={HEIGHT - 4} rx="8" />
    {/if}

    {#each Array(STRINGS) as _, s (s)}
      <line class="string" x1={LEFT} y1={TOP + s * GAP} x2={right} y2={TOP + s * GAP} />
    {/each}
    <text class="tab-letter" x="14" y="72">T</text>
    <text class="tab-letter" x="14" y="92">A</text>
    <text class="tab-letter" x="14" y="112">B</text>

    {#each Array(bars.length + 1) as _, i (i)}
      <line class="barline" x1={barX(i)} y1={TOP} x2={barX(i)} y2={BOTTOM} />
    {/each}

    {#each bars as bar, i (bar.index)}
      <text class="chord" class:is-now={i === local} x={barX(i) + 14} y="24">{prettyName(bar.chord)}</text>

      {#each bar.events as event, e (e)}
        {@const x = slotX(i, event.slot)}
        {#each event.notes as note (note.string)}
          <rect class="knockout" class:on-now={i === local} x={x - 4.5 - (note.fret > 9 ? 3 : 0)} y={yFor(note.string) - 5.5} width={9 + (note.fret > 9 ? 6 : 0)} height="11" />
          <text class="fret" x={x} y={yFor(note.string) + 4}>{note.fret}</text>
        {/each}
        {#if event.dir === "down"}
          <path class="arrow" d="M{x} 28V38M{x - 3} 35L{x} 38L{x + 3} 35" />
        {:else if event.dir === "up"}
          <path class="arrow" d="M{x} 38V28M{x - 3} 31L{x} 28L{x + 3} 31" />
        {/if}
      {/each}
    {/each}

    {#if playX !== null}
      <line class="playhead" x1={playX} y1="6" x2={playX} y2={HEIGHT - 6} />
      <path class="playhead-cap" d="M{playX - 5} 4h10l-5 6z" />
    {/if}
  </svg>

  {#if onseek}
    <div class="seek" style="left: {(LEFT / width) * 100}%; width: {((bars.length * BAR_W) / width) * 100}%; {fit ? '' : `max-width: ${((bars.length * BAR_W) / 1140) * 100}%`}">
      {#each bars as bar (bar.index)}
        <button type="button" aria-label="Play from bar {bar.index + 1}, {prettyName(bar.chord)}" onclick={() => onseek(bar.index)}></button>
      {/each}
    </div>
  {/if}
</div>
</div>

<style>
  /* On a phone the line keeps a readable size and scrolls sideways. */
  .tab-scroll {
    overflow-x: auto;
  }

  .tab-line {
    position: relative;
    min-width: 600px;
  }

  /* Sized by its container (which scrolls instead, on a phone). */
  .fit,
  .fit .tab-line {
    overflow: visible;
    min-width: 0;
  }

  svg {
    display: block;
    width: 100%;
    height: auto;
    overflow: visible;
  }

  .now {
    fill: var(--accent-soft);
  }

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

  .chord {
    fill: var(--ink);
    font-family: var(--font-display);
    font-size: 17px;
    font-weight: 600;
  }

  .chord.is-now {
    fill: var(--accent-ink);
  }


  .knockout {
    fill: var(--tab-ground, var(--surface));
  }

  .knockout.on-now {
    fill: var(--accent-soft);
  }

  .fret {
    fill: var(--ink);
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 500;
    text-anchor: middle;
  }

  .arrow {
    stroke: var(--ink-body);
    stroke-width: 1.25;
    fill: none;
    stroke-linecap: round;
    stroke-linejoin: round;
  }


  .playhead {
    stroke: var(--accent);
    stroke-width: 2;
  }

  .playhead-cap {
    fill: var(--accent);
  }

  .seek {
    position: absolute;
    top: 0;
    bottom: 0;
    display: flex;
  }

  .seek button {
    flex: 1;
    border: 0;
    padding: 0;
    background: transparent;
    cursor: pointer;
    border-radius: var(--radius-md);
  }

  .seek button:hover {
    box-shadow: inset 0 0 0 1px var(--line-strong);
  }

  .seek button:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
</style>
