<script module>
  /** Space before the first note of a bar. */
  export const PAD = 18;
  const LEFT = 34;
  const LINE_WIDTH = 1140;

  /** Width of one beat: wide enough for its notes, never cramped for slow ones. */
  export const beatWidth = (div) => Math.max(div * 22, 64);
  export const barWidth = (bar) => PAD + 4 * beatWidth(bar.div);

  /** Splits bars into lines of tab that each fit the page width. */
  export function tabLines(bars, width = LINE_WIDTH - LEFT - 6) {
    const lines = [];
    let line = [];
    let used = 0;
    for (const bar of bars) {
      const w = barWidth(bar);
      if (line.length && used + w > width) {
        lines.push(line);
        line = [];
        used = 0;
      }
      line.push(bar);
      used += w;
    }
    if (line.length) lines.push(line);
    return lines;
  }
</script>

<script>
  /**
   * One line of legato tab: chord names over the bars, how each note is
   * played (h, p, a pick stroke or m for the middle finger) in a row above
   * the staff, slurs on the strings, and the rhythm underneath, with
   * triplets and sextuplets numbered. The bar that is playing is tinted and
   * the note that is sounding turns the accent colour.
   *
   * `bars` come from buildExercise (exercises.js); `playhead` is
   * `{ bar, beat }` or null.
   */
  import { prettyName } from "../../theory.js";

  let { bars = [], playhead = null, label = "Tab" } = $props();

  const TOP = 56;
  const GAP = 13;
  const STRINGS = 6;
  const BOTTOM = TOP + (STRINGS - 1) * GAP;
  const MARK_Y = 40;
  const STEM_TOP = BOTTOM + 10;
  const STEM_BOTTOM = BOTTOM + 26;
  const HEIGHT = STEM_BOTTOM + 18;

  const starts = $derived(bars.reduce((xs, bar, i) => [...xs, (xs[i] ?? LEFT) + barWidth(bar)], [LEFT]));
  const right = $derived(starts.at(-1));
  const width = $derived(right + 4);

  const yFor = (string) => TOP + (STRINGS - 1 - string) * GAP;
  const noteX = (i, beat) => starts[i] + PAD + beat * beatWidth(bars[i].div);

  const local = $derived(playhead ? bars.findIndex((b) => b.index === playhead.bar) : -1);
  const playX = $derived(local >= 0 ? noteX(local, playhead.beat) : null);
  const sounding = (bar, note) =>
    playhead && bar.index === playhead.bar && playhead.beat >= note.beat && playhead.beat < note.beat + note.dur;

  /** Where a slur into this note starts: the note before, or the bar line if it was in the last bar. The h or p sits over the note it sounds. */
  function slurFrom(i, n) {
    const bar = bars[i];
    if (n > 0) return noteX(i, bar.notes[n - 1].beat);
    return starts[i] - 6;
  }

  /** The notes of a bar grouped by beat, for stems and beams. */
  function beats(bar) {
    return [0, 1, 2, 3].map((b) => bar.notes.filter((n) => n.beat >= b - 1e-9 && n.beat < b + 1 - 1e-9));
  }

  const knock = (fret) => (fret > 9 ? 16 : 10);
</script>

<div class="tab-scroll">
  <svg viewBox="0 0 {width} {HEIGHT}" role="img" aria-label={label} style="max-width: {(width / 1140) * 100}%">
    {#if local >= 0}
      <rect class="now" x={starts[local] + 1} y="2" width={barWidth(bars[local]) - 2} height={HEIGHT - 4} rx="8" />
    {/if}

    {#each Array(STRINGS) as _, s (s)}
      <line class="string" x1={LEFT} y1={TOP + s * GAP} x2={right} y2={TOP + s * GAP} />
    {/each}
    <text class="tab-letter" x="14" y={TOP + 17}>T</text>
    <text class="tab-letter" x="14" y={TOP + 34}>A</text>
    <text class="tab-letter" x="14" y={TOP + 51}>B</text>

    {#each starts as x, i (i)}
      <line class="barline" x1={x} y1={TOP} x2={x} y2={BOTTOM} />
    {/each}

    {#each bars as bar, i (bar.index)}
      {@const chordChanged = i === 0 || bars[i - 1].chord !== bar.chord}
      {#if chordChanged}
        <text class="chord" class:is-now={i === local} x={starts[i] + 10} y="20">{prettyName(bar.chord)}</text>
      {/if}
      <text class="bar-number" x={starts[i] + 4} y={TOP - 4}>{bar.index + 1}</text>

      {#each bar.notes as note, n (n)}
        {@const x = noteX(i, note.beat)}
        {@const y = yFor(note.string)}
        {#if note.how === "hammer" || note.how === "pull"}
          {@const x0 = slurFrom(i, n)}
          <path class="slur" d="M{x0 + 3} {y - 7}Q{(x0 + x) / 2} {y - 15} {x - 3} {y - 7}" />
          <text class="mark" x={x} y={MARK_Y}>{note.how === "hammer" ? "h" : "p"}</text>
        {:else if note.how === "finger"}
          <text class="mark mark--finger" x={x} y={MARK_Y}>m</text>
        {:else if note.stroke === "down"}
          <path class="stroke" d="M{x - 4} {MARK_Y}V{MARK_Y - 7}H{x + 4}V{MARK_Y}" />
        {:else if note.stroke === "up"}
          <path class="stroke" d="M{x - 3.5} {MARK_Y - 8}L{x} {MARK_Y}L{x + 3.5} {MARK_Y - 8}" />
        {/if}
        <rect class="knockout" class:on-now={i === local} x={x - knock(note.fret) / 2} y={y - 6} width={knock(note.fret)} height="12" />
        <text class="fret" class:is-sounding={sounding(bar, note)} x={x} y={y + 4}>{note.fret}</text>
      {/each}

      {#each beats(bar) as group, b (b)}
        {#if group.length}
          {@const xs = group.map((note) => noteX(i, note.beat))}
          {#each xs as x, k (k)}
            <line class="stem" x1={x} y1={STEM_TOP} x2={x} y2={STEM_BOTTOM} />
          {/each}
          {#if group.length > 1}
            <line class="beam" x1={xs[0]} y1={STEM_BOTTOM} x2={xs.at(-1)} y2={STEM_BOTTOM} />
            {#if bar.div >= 4}
              <line class="beam" x1={xs[0]} y1={STEM_BOTTOM - 5} x2={xs.at(-1)} y2={STEM_BOTTOM - 5} />
            {/if}
            {#if bar.div === 3 || bar.div === 6}
              <text class="tuplet" x={(xs[0] + xs.at(-1)) / 2} y={STEM_BOTTOM + 13}>{bar.div}</text>
            {/if}
          {/if}
        {/if}
      {/each}
    {/each}

    {#if playX !== null}
      <line class="playhead" x1={playX} y1="6" x2={playX} y2={HEIGHT - 4} />
      <path class="playhead-cap" d="M{playX - 5} 4h10l-5 6z" />
    {/if}
  </svg>
</div>

<style>
  .tab-scroll {
    overflow-x: auto;
  }

  svg {
    display: block;
    width: 100%;
    min-width: 560px;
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

  .bar-number {
    fill: var(--ink-muted);
    font-family: var(--font-body);
    font-size: 10px;
  }

  .mark {
    fill: var(--ink-body);
    font-family: var(--font-body);
    font-size: 11px;
    font-style: italic;
    text-anchor: middle;
  }

  .mark--finger {
    fill: var(--accent-ink);
    font-weight: 600;
  }

  .slur,
  .stroke {
    fill: none;
    stroke: var(--ink-muted);
    stroke-width: 1.1;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .stroke {
    stroke: var(--ink-body);
    stroke-width: 1.4;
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

  .fret.is-sounding {
    fill: var(--accent-ink);
    font-weight: 700;
  }

  .stem {
    stroke: var(--ink-body);
    stroke-width: 1.25;
  }

  .beam {
    stroke: var(--ink-body);
    stroke-width: 3;
  }

  .tuplet {
    fill: var(--ink-muted);
    font-family: var(--font-body);
    font-size: 10px;
    font-style: italic;
    text-anchor: middle;
  }

  .playhead {
    stroke: var(--accent);
    stroke-width: 2;
  }

  .playhead-cap {
    fill: var(--accent);
  }
</style>
