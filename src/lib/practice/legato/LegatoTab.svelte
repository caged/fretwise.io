<script>
  /**
   * One line of legato tab: chord names over the bars, and for the picking
   * variants how a note is played (a pick stroke, or m for the middle
   * finger) in a row above the staff, and slurs on the strings for
   * hammer-ons and pull-offs (no h or p letters). It shares the look of
   * every practice tab (tab/*): light strings, no rhythm stems; notes sit where they fall in
   * time, and triplets and sextuplets get a small number under the staff.
   * The bar that is playing is tinted and the note that is sounding turns
   * the accent colour.
   *
   * Every beat has its own rhythm (bar.beats), so each beat is as wide as
   * its notes need, and notes sit where they fall in time. `bars` are one pattern's tab bars from
   * buildWorkout (exercises.js); `playhead` is `{ bar, beat }` with the
   * tab bar's index, or null.
   */
  import { prettyName } from "../../theory.js";
  import { PAD, beatWidth, barLayout, barWidth } from "./layout.js";
  import { LEFT } from "../tab/staff.js";
  import { FOOT, stringY, bottomOf } from "../tab/staff.js";
  import TabStaff from "../tab/TabStaff.svelte";
  import TabFret from "../tab/TabFret.svelte";
  import TabChord from "../tab/TabChord.svelte";
  import TabNow from "../tab/TabNow.svelte";
  import TabPlayhead from "../tab/TabPlayhead.svelte";

  let { bars = [], playhead = null, label = "Tab" } = $props();

  const MARK_Y = 40;
  /** Pick strokes and m need a row over the staff; plain legato lines sit like the jam tab. */
  const marked = $derived(bars.some((bar) => bar.notes.some((note) => note.stroke || note.how === "finger")));
  const TOP = $derived(marked ? 56 : 50);
  const CHORD_Y = $derived(marked ? 20 : 24);
  const TUPLET_Y = $derived(bottomOf(TOP) + 16);
  const HEIGHT = $derived(TUPLET_Y + FOOT - 6);

  const starts = $derived(bars.reduce((xs, bar, i) => [...xs, (xs[i] ?? LEFT) + barWidth(bar)], [LEFT]));
  const right = $derived(starts.at(-1));
  const width = $derived(right + 4);

  const layouts = $derived(bars.map(barLayout));
  function noteX(i, beat) {
    const whole = Math.min(bars[i].beats.length - 1, Math.floor(beat + 1e-9));
    return starts[i] + PAD + layouts[i].offsets[whole] + (beat - whole) * beatWidth(bars[i].beats[whole]);
  }

  const local = $derived(playhead ? bars.findIndex((b) => b.index === playhead.bar) : -1);
  const playX = $derived(local >= 0 ? noteX(local, playhead.beat) : null);
  const sounding = (bar, note) =>
    playhead && bar.index === playhead.bar && playhead.beat >= note.beat && playhead.beat < note.beat + note.dur;

  /** Where a slur into this note starts: the note before, or the bar line if it was in the last bar. */
  function slurFrom(i, n) {
    if (n > 0) return noteX(i, bars[i].notes[n - 1].beat);
    return starts[i] - 6;
  }

  /** The notes of a bar grouped by beat. */
  function beats(bar) {
    return bar.beats.map((_, b) => bar.notes.filter((n) => n.beat >= b - 1e-9 && n.beat < b + 1 - 1e-9));
  }
  const isTuplet = (dur) => Math.round(1 / dur) % 3 === 0;
  /** Runs of tuplet notes in a beat (a triplet or a sextuplet), to number them. */
  function tuplets(notes) {
    const runs = [];
    notes.forEach((note, k) => {
      if (!isTuplet(note.dur)) return;
      const last = runs.at(-1);
      if (last && last.end === k - 1 && Math.abs(notes[k - 1].dur - note.dur) < 1e-6) last.end = k;
      else runs.push({ start: k, end: k });
    });
    return runs.filter((run) => run.end > run.start);
  }
</script>

<div class="tab-scroll">
  <svg viewBox="0 0 {width} {HEIGHT}" role="img" aria-label={label} style="max-width: {Math.min(100, (width / 800) * 100)}%">
    {#if local >= 0}
      <TabNow x={starts[local]} width={barWidth(bars[local])} height={HEIGHT} />
    {/if}

    <TabStaff top={TOP} {right} barlines={starts} />

    {#each bars as bar, i (bar.index)}
      {@const chordChanged = i === 0 || bars[i - 1].chord !== bar.chord}
      {#if chordChanged}
        <TabChord x={starts[i] + 14} y={CHORD_Y} name={prettyName(bar.chord)} now={i === local} />
      {/if}

      {#each bar.notes as note, n (n)}
        {@const x = noteX(i, note.beat)}
        {@const y = stringY(TOP, note.string)}
        {#if note.how === "hammer" || note.how === "pull"}
          {@const x0 = slurFrom(i, n)}
          <path class="slur" d="M{x0 + 3} {y - 7}Q{(x0 + x) / 2} {y - 15} {x - 3} {y - 7}" />
        {/if}
        {#if note.how === "finger"}
          <text class="mark mark--finger" x={x} y={MARK_Y}>m</text>
        {:else if note.stroke === "down"}
          <path class="stroke" d="M{x - 4} {MARK_Y}V{MARK_Y - 7}H{x + 4}V{MARK_Y}" />
        {:else if note.stroke === "up"}
          <path class="stroke" d="M{x - 3.5} {MARK_Y - 8}L{x} {MARK_Y}L{x + 3.5} {MARK_Y - 8}" />
        {/if}
        <TabFret {x} {y} fret={note.fret} now={i === local} sounding={sounding(bar, note)} />
      {/each}

      {#each beats(bar) as group, b (b)}
        {#each tuplets(group) as run (run.start)}
          <text class="tuplet" x={(noteX(i, group[run.start].beat) + noteX(i, group[run.end].beat)) / 2} y={TUPLET_Y}>{run.end - run.start + 1}</text>
        {/each}
      {/each}
    {/each}

    {#if playX !== null}
      <TabPlayhead x={playX} height={HEIGHT} />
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

  .slur {
    fill: none;
    stroke: var(--ink-muted);
    stroke-width: 1.1;
    stroke-linecap: round;
  }

  .stroke {
    fill: none;
    stroke: var(--ink-body);
    stroke-width: 1.4;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .tuplet {
    fill: var(--ink-muted);
    font-family: var(--font-body);
    font-size: 10px;
    font-style: italic;
    text-anchor: middle;
  }
</style>
