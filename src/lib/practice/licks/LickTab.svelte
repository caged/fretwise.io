<script>
  /**
   * One line of lick tab in the shared practice tab style (tab/*): chord
   * names over the bars, notes where they fall in time, small grace notes
   * just before the note they lead to, slides as a slanted line between
   * frets, hammer-ons as an arc, bends as an arrow up to "full" or "½" (a
   * dashed line while one is held), releases as an arrow back down, and a
   * note held under a new one in brackets. The time signature shows at
   * the start and wherever it changes. The bar that is playing is
   * tinted and the note that is sounding turns the accent colour.
   *
   * `line` is one of layout.js's lines; `bars` is the whole lick, so a slide
   * can start from the bar before; `playhead` is `{ bar, beat }` or null.
   */
  import { prettyName } from "../../theory.js";
  import { noteX, xAt } from "./layout.js";
  import { FOOT, GAP, LEFT, stringY, bottomOf, sizeOf, knockWidth } from "../tab/staff.js";
  import TabStaff from "../tab/TabStaff.svelte";
  import TabFret from "../tab/TabFret.svelte";
  import TabChord from "../tab/TabChord.svelte";
  import TabNow from "../tab/TabNow.svelte";
  import TabPlayhead from "../tab/TabPlayhead.svelte";

  let { line, bars = [], playhead = null, label = "Tab", final = false } = $props();

  const TOP = 58;
  const CHORD_Y = 22;
  /** Where a bend arrow tops out, and its label. */
  const PEAK = TOP - 9;
  const HEIGHT = bottomOf(TOP) + FOOT;

  const starts = $derived(line.layouts.reduce((xs, l, i) => [...xs, xs[i] + l.width], [LEFT]));
  const right = $derived(starts.at(-1));
  const barlines = $derived(final ? starts.slice(0, -1) : starts);
  const width = $derived(right + 4);

  /** x of a note in this line, or null when its bar is on another line. */
  function xOf(note) {
    const i = line.bars.findIndex((b) => b.index === note.bar);
    if (i < 0) return null;
    return starts[i] + noteX(line.bars[i], line.layouts[i], note);
  }

  /** The note before this one on its string, in this bar or the one before. */
  function previousOn(note) {
    const bar = bars[note.bar];
    const before = bar.notes.filter((n) => n.string === note.string && n.beat < note.beat - 1e-6);
    if (before.length) return before.at(-1);
    const prior = bars[note.bar - 1]?.notes.filter((n) => n.string === note.string);
    return prior?.at(-1) ?? null;
  }

  /** The next note in the bar after this one, of any string. */
  function nextAfter(note) {
    return bars[note.bar].notes.find((n) => n.beat > note.beat + 1e-6) ?? null;
  }

  const half = (note) => (note.tie ? 12 : note.grace ? (note.fret > 9 ? 5 : 3) : knockWidth(note.fret) / 2);
  /** The longest a slide line is drawn: a long held note slides at its end, so the line stays near the note it reaches. */
  const SLIDE = 30;

  /** A slide: a slanted line from the note before, rising or falling with the pitch. */
  function slidePath(note, x) {
    const from = previousOn(note);
    if (!from) return null;
    const fromX = xOf(from) ?? starts[0] - 4;
    const y = stringY(TOP, note.string);
    const x1 = x - half(note) - 2;
    const x0 = Math.max(fromX + half(from) + 2, x1 - SLIDE);
    const rise = note.fret > from.fret ? -1 : 1;
    return `M${x0} ${y - 3.5 * rise}L${x1} ${y + 3.5 * rise}`;
  }

  /** A hammer-on: the arc over the string from the note before. */
  function slurPath(note, x) {
    const from = previousOn(note);
    if (!from) return null;
    const x0 = xOf(from) ?? starts[0] - 6;
    const y = stringY(TOP, note.string);
    return `M${x0 + 2} ${y - 7}Q${(x0 + x) / 2} ${y - 15} ${x - 2} ${y - 7}`;
  }

  /** The bend arrow, and how far its hold line runs (to the next note, when that is a beat or more away). */
  function bendMark(note, x) {
    const y = stringY(TOP, note.string);
    const tip = x + 16;
    const next = nextAfter(note);
    const holdTo = next && next.beat - note.beat >= 1 ? xOf(next) - 12 : null;
    return {
      path: `M${x + half(note) + 1} ${y}Q${tip} ${y} ${tip} ${PEAK + 4}`,
      head: `M${tip - 3} ${PEAK + 5}L${tip} ${PEAK - 1}L${tip + 3} ${PEAK + 5}Z`,
      tip,
      label: note.bend >= 2 ? "full" : note.bend === 1 ? "½" : `${note.bend / 2}`,
      holdTo,
    };
  }

  /** The release arrow: from the top of the bend before it, down to this note. */
  function releaseMark(note, x) {
    const from = previousOn(note);
    if (!from?.bend) return null;
    const fromX = xOf(from);
    if (fromX === null) return null;
    const y = stringY(TOP, note.string);
    const startX = fromX + 16;
    const end = x - half(note) - 1;
    return {
      path: `M${startX} ${PEAK}Q${end} ${PEAK} ${end} ${y - 9}`,
      head: `M${end - 3} ${y - 11}L${end} ${y - 5}L${end + 3} ${y - 11}Z`,
    };
  }

  const local = $derived(playhead ? line.bars.findIndex((b) => b.index === playhead.bar) : -1);
  const playX = $derived(local >= 0 ? starts[local] + xAt(line.layouts[local], playhead.beat) : null);
  const sounding = (note) =>
    playhead && note.bar === playhead.bar && playhead.beat >= note.beat && playhead.beat < note.beat + note.dur;
</script>

<div class="tab-scroll">
  <svg viewBox="0 0 {width} {HEIGHT}" role="img" aria-label={label} style={sizeOf(width)}>
    {#if local >= 0}
      <TabNow x={starts[local]} width={line.layouts[local].width} height={HEIGHT} />
    {/if}

    <TabStaff top={TOP} {right} {barlines} />
    {#if final}
      <line class="final-thin" x1={right - 5} y1={TOP} x2={right - 5} y2={bottomOf(TOP)} />
      <line class="final-thick" x1={right - 1} y1={TOP} x2={right - 1} y2={bottomOf(TOP)} />
    {/if}

    {#each line.bars as bar, i (bar.index)}
      {@const chordChanged = bar.index === 0 || i === 0 || bars[bar.index - 1].chord !== bar.chord}
      {#if chordChanged}
        <TabChord x={starts[i] + 14} y={CHORD_Y} name={prettyName(bar.chord)} now={i === local} />
      {/if}

      {#if bar.showMeter}
        {@const [top, bottom] = bar.meter.split("/")}
        <text class="meter" x={starts[i] + 15} y={TOP + GAP * 1.5 + 5}>{top}</text>
        <text class="meter" x={starts[i] + 15} y={TOP + GAP * 3.5 + 5}>{bottom}</text>
      {/if}

      {#each bar.notes as note, n (n)}
        {@const x = xOf(note)}
        {@const y = stringY(TOP, note.string)}
        {#if note.how === "slide"}
          {@const d = slidePath(note, x)}
          {#if d}<path class="mark" d={d} />{/if}
        {:else if note.how === "hammer" || note.how === "pull"}
          {@const d = slurPath(note, x)}
          {#if d}<path class="mark" d={d} />{/if}
        {:else if note.how === "release"}
          {@const release = releaseMark(note, x)}
          {#if release}
            <path class="mark" d={release.path} />
            <path class="head" d={release.head} />
          {/if}
        {/if}

        {#if note.bend}
          {@const bend = bendMark(note, x)}
          <path class="mark" d={bend.path} />
          <path class="head" d={bend.head} />
          <text class="bend-label" x={bend.tip} y={PEAK - 5}>{bend.label}</text>
          {#if bend.holdTo}
            <line class="hold" x1={bend.tip + 3} y1={PEAK + 1} x2={bend.holdTo} y2={PEAK + 1} />
          {/if}
        {/if}

        {#if note.tie}
          <rect class="knockout" class:on-now={i === local} x={x - 12} y={y - 5.5} width="24" height="11" />
          <text class="tie" class:is-sounding={sounding(note)} {x} y={y + 4}>({note.fret})</text>
        {:else if note.grace}
          <rect class="knockout" class:on-now={i === local} x={x - half(note) - 1} y={y - 4.5} width={half(note) * 2 + 2} height="9" />
          <text class="grace" class:is-sounding={sounding(note)} {x} y={y + 3}>{note.fret}</text>
        {:else}
          <TabFret {x} {y} fret={note.fret} now={i === local} sounding={sounding(note)} />
        {/if}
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
    height: auto;
    overflow: visible;
  }

  .mark {
    fill: none;
    stroke: var(--ink-muted);
    stroke-width: 1.1;
    stroke-linecap: round;
  }

  .head {
    fill: var(--ink-muted);
  }

  .hold {
    stroke: var(--ink-muted);
    stroke-width: 1;
    stroke-dasharray: 3 3;
  }

  .bend-label {
    fill: var(--ink-body);
    font-family: var(--font-body);
    font-size: 10px;
    font-style: italic;
    text-anchor: middle;
  }

  .knockout {
    fill: var(--tab-ground, var(--surface));
  }

  .knockout.on-now {
    fill: var(--accent-soft);
  }

  .grace,
  .tie {
    fill: var(--ink);
    font-family: var(--font-mono);
    text-anchor: middle;
  }

  .grace {
    font-size: 8px;
  }

  .tie {
    font-size: 11px;
    font-weight: 500;
  }

  .grace.is-sounding,
  .tie.is-sounding {
    fill: var(--accent-ink);
    font-weight: 700;
  }

  .meter {
    fill: var(--ink);
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 700;
    text-anchor: middle;
  }

  .final-thin {
    stroke: var(--line-control);
    stroke-width: 1;
  }

  .final-thick {
    stroke: var(--line-control);
    stroke-width: 3;
  }
</style>
