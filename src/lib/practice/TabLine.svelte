<script>
  /**
   * One line of tab: up to four bars, with the chord name over each bar,
   * strum arrows over strummed bars, fret numbers on six strings and the
   * rhythm underneath. The bar that is playing gets a tint and a playhead.
   *
   * `bars` come from buildSession (session.js). `playhead` is the global bar
   * index and how far into it the music is, in eighth notes
   * (`{ bar, slots }`, slots 0–8), or null.
   */
  import { prettyName } from "../theory.js";
  import { SLOTS } from "./session.js";

  let {
    bars = [],
    playhead = null,
    showTechnique = false,
    label = "Tab",
    onseek = undefined,
  } = $props();

  const LEFT = 34;
  const BAR_W = 276;
  const SLOT_X = 22;
  const SLOT_W = 33.7;
  const TOP = 50;
  const GAP = 13;
  const STRINGS = 6;
  const BOTTOM = TOP + (STRINGS - 1) * GAP;
  const STEM_TOP = 124;
  const STEM_BOTTOM = 140;

  const width = $derived(LEFT + bars.length * BAR_W + 2);
  const right = $derived(LEFT + bars.length * BAR_W);

  const yFor = (string) => TOP + (STRINGS - 1 - string) * GAP;
  const barX = (i) => LEFT + i * BAR_W;
  const slotX = (i, slot) => barX(i) + SLOT_X + slot * SLOT_W;

  /** Which slots of a bar have something on them, for the rhythm under the staff. */
  const hits = (bar) => {
    const on = Array(SLOTS).fill(false);
    bar.events.forEach((e) => (on[e.slot] = true));
    return on;
  };

  const local = $derived(playhead ? bars.findIndex((b) => b.index === playhead.bar) : -1);
  const playX = $derived(local >= 0 ? slotX(local, 0) + playhead.slots * SLOT_W : null);

  const techniqueLabel = (bar) => {
    const how = bar.technique === "strum" ? "strum" : "arp";
    const shape = bar.voicing.set
      ? `${bar.voicing.label.replace(/^Triad, /, "")}, ${bar.voicing.set}`
      : bar.voicing.label;
    return `${how} · ${shape.toLowerCase()}`;
  };
</script>

<div class="tab-scroll">
<div class="tab-line">
  <svg viewBox="0 0 {width} 150" role="img" aria-label={label} style="max-width: {(width / 1140) * 100}%">
    {#if local >= 0}
      <rect class="now" x={barX(local) + 1} y="2" width={BAR_W - 2} height="146" rx="8" />
    {/if}

    {#each Array(STRINGS) as _, s (s)}
      <line class="string" x1={LEFT} y1={TOP + s * GAP} x2={right} y2={TOP + s * GAP} />
    {/each}
    <text class="tab-letter" x="14" y="67">T</text>
    <text class="tab-letter" x="14" y="84">A</text>
    <text class="tab-letter" x="14" y="101">B</text>

    {#each Array(bars.length + 1) as _, i (i)}
      <line class="barline" x1={barX(i)} y1={TOP} x2={barX(i)} y2={BOTTOM} />
    {/each}

    {#each bars as bar, i (bar.index)}
      {@const on = hits(bar)}
      <text class="chord" class:is-now={i === local} x={barX(i) + 14} y="24">{prettyName(bar.chord)}</text>
      {#if showTechnique}
        <text class="technique" x={barX(i) + 22 + prettyName(bar.chord).length * 10} y="24">{techniqueLabel(bar)}</text>
      {/if}
      <text class="bar-number" x={barX(i) + 4} y="45">{bar.index + 1}</text>

      {#each bar.events as event, e (e)}
        {@const x = slotX(i, event.slot)}
        {#each event.notes as note (note.string)}
          <rect class="knockout" class:on-now={i === local} x={x - 5 - (note.fret > 9 ? 3 : 0)} y={yFor(note.string) - 6} width={10 + (note.fret > 9 ? 6 : 0)} height="12" />
          <text class="fret" x={x} y={yFor(note.string) + 4}>{note.fret}</text>
        {/each}
        {#if event.dir === "down"}
          <path class="arrow" d="M{x} 28V38M{x - 3} 35L{x} 38L{x + 3} 35" />
        {:else if event.dir === "up"}
          <path class="arrow" d="M{x} 38V28M{x - 3} 31L{x} 28L{x + 3} 31" />
        {/if}
      {/each}

      <!-- rhythm: a stem per hit, eighth pairs beamed, a lone off-beat flagged -->
      {#each Array(SLOTS / 2) as _, beat (beat)}
        {@const a = on[beat * 2]}
        {@const b = on[beat * 2 + 1]}
        {@const xa = slotX(i, beat * 2)}
        {@const xb = slotX(i, beat * 2 + 1)}
        {#if a}<line class="stem" x1={xa} y1={STEM_TOP} x2={xa} y2={STEM_BOTTOM} />{/if}
        {#if b}<line class="stem" x1={xb} y1={STEM_TOP} x2={xb} y2={STEM_BOTTOM} />{/if}
        {#if a && b}
          <line class="beam" x1={xa} y1={STEM_BOTTOM} x2={xb} y2={STEM_BOTTOM} />
        {:else if b}
          <path class="flag" d="M{xb} {STEM_BOTTOM}c3 -3 6 -5 6 -10" />
        {/if}
      {/each}
    {/each}

    {#if playX !== null}
      <line class="playhead" x1={playX} y1="6" x2={playX} y2="146" />
      <path class="playhead-cap" d="M{playX - 5} 4h10l-5 6z" />
    {/if}
  </svg>

  {#if onseek}
    <div class="seek" style="left: {(LEFT / width) * 100}%; width: {((bars.length * BAR_W) / width) * 100}%; max-width: {((bars.length * BAR_W) / 1140) * 100}%">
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
    stroke: var(--line-control);
    stroke-width: 1;
  }

  .barline {
    stroke: var(--ink);
    stroke-width: 1;
  }

  .tab-letter {
    fill: var(--ink-muted);
    font-family: var(--font-mono);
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

  .technique,
  .bar-number {
    fill: var(--ink-muted);
    font-family: var(--font-body);
  }

  .technique {
    font-size: 12px;
  }

  .bar-number {
    font-size: 10px;
  }

  .knockout {
    fill: var(--surface);
  }

  .knockout.on-now {
    fill: var(--accent-soft);
  }

  .fret {
    fill: var(--ink);
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 500;
    text-anchor: middle;
  }

  .arrow,
  .flag {
    stroke: var(--ink-muted);
    stroke-width: 1.25;
    fill: none;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .stem {
    stroke: var(--ink-body);
    stroke-width: 1.25;
  }

  .beam {
    stroke: var(--ink-body);
    stroke-width: 3;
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
