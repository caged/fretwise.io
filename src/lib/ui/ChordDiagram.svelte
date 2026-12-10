<script>
  import { onNoteOn } from "../noteEvents.js";
  import { pulseHalo } from "../pulse.js";
  import { FRET_WINDOW } from "../../frets/chordFingerings.js";
  import { prettyName } from "../theory.js";

  /**
   * A chord box in the Clean Slate style: strings run top to bottom, low
   * string on the left; dots carry finger numbers; a pill is a barre. Drawn
   * as plain SVG so it picks up the theme's ink colour.
   *
   * `shape` is one entry of getChordVariations(...).positions. Pass
   * `stringNotes` (low string first, null for muted) to label each string.
   *
   * Triad shapes (frets/triads.js) carry `labels` and `roles` per string:
   * dots then show the degree (R, ♭3, 5) instead of a finger, roots in ink and
   * the other tones in the accent colour, and `showMutes: false` leaves out the X marks.
   *
   * When a note-on arrives whose `source` is this shape (or `source`, if
   * given), the dot for that note pulses: `shape.midi` lists the sounding
   * strings low to high, so the event's index picks the string.
   */
  let { shape, label, stringNotes = [], frets = FRET_WINDOW, source = undefined } = $props();

  const GAP_X = 22;
  const GAP_Y = 28;
  const LEFT = 22;
  const TOP = 36;

  const count = $derived(shape?.fingers?.length ?? 6);
  const base = $derived(shape?.position ?? 1);
  const right = $derived(LEFT + (count - 1) * GAP_X);
  const bottom = $derived(TOP + frets * GAP_Y);
  const showNotes = $derived(stringNotes.some(Boolean));
  const width = $derived(right + 44);
  const height = $derived(bottom + (showNotes ? 30 : 12));

  // svguitar numbers strings 1 (high) … n (low); we draw low on the left.
  const xFor = (stringNumber) => LEFT + (count - stringNumber) * GAP_X;
  const yFor = (fret) => TOP + (fret - 0.5) * GAP_Y;

  const barres = $derived(
    (shape?.barres ?? []).map((b) => {
      const from = xFor(b.fromString);
      const to = xFor(b.toString);
      return {
        ...b,
        x: Math.min(from, to),
        span: Math.abs(to - from),
        finger: shape.fingerNumbers?.[count - b.fromString] || null,
      };
    }),
  );

  const covered = (stringNumber, fret) =>
    (shape?.barres ?? []).some(
      (b) =>
        b.fret === fret &&
        stringNumber <= Math.max(b.fromString, b.toString) &&
        stringNumber >= Math.min(b.fromString, b.toString),
    );

  const showMutes = $derived(shape?.showMutes ?? true);

  const marks = $derived(
    (shape?.fingers ?? []).map(([stringNumber, fret]) => ({
      x: xFor(stringNumber),
      fret,
      finger: shape.labels?.[count - stringNumber] ?? (shape.fingerNumbers?.[count - stringNumber] || null),
      role: shape.roles?.[count - stringNumber] ?? null,
      hidden: typeof fret === "number" && fret > 0 && covered(stringNumber, fret),
    })),
  );

  // One halo per sounding string, in shape.midi order (low string first).
  const halos = $derived(
    marks
      .filter((mark) => typeof mark.fret === "number")
      .map((mark) => ({ x: mark.x, y: mark.fret === 0 ? 20 : yFor(mark.fret), r: mark.fret === 0 && !mark.role ? 6 : 9 })),
  );

  let svgEl = $state();

  $effect(() =>
    onNoteOn((event) => {
      if (!svgEl || event.source == null || event.source !== (source ?? shape)) return;
      const halo = svgEl.querySelector(`[data-halo="${event.index}"]`);
      if (halo) pulseHalo(halo);
    }),
  );
</script>

<svg
  bind:this={svgEl}
  viewBox="0 0 {width} {height}"
  role="img"
  aria-label={label}
  class="chord-diagram">
  {#each Array(frets + 1) as _, i (i)}
    <line x1={LEFT} y1={TOP + i * GAP_Y} x2={right} y2={TOP + i * GAP_Y} />
  {/each}
  {#each Array(count) as _, i (i)}
    <line x1={LEFT + i * GAP_X} y1={TOP} x2={LEFT + i * GAP_X} y2={bottom} />
  {/each}

  {#each halos as halo, i (i)}
    <circle class="halo" data-halo={i} cx={halo.x} cy={halo.y} r={halo.r} />
  {/each}

  {#if base === 1}
    <rect class="nut" x={LEFT - 0.5} y={TOP - 4} width={right - LEFT + 1} height="4" />
  {:else}
    <text class="muted" x={right + 15} y={TOP + 18}>{base}fr</text>
  {/if}

  {#each barres as barre, i (i)}
    <rect class="ink" x={barre.x - 9} y={yFor(barre.fret) - 9} width={barre.span + 18} height="18" rx="9" />
    {#if barre.finger}
      <text class="finger" x={barre.x + barre.span / 2} y={yFor(barre.fret) + 4}>{barre.finger}</text>
    {/if}
  {/each}

  {#each marks as mark, i (i)}
    {#if mark.fret === "x" && showMutes}
      <path class="mute" d="M{mark.x - 5} 15L{mark.x + 5} 25M{mark.x + 5} 15L{mark.x - 5} 25" />
    {:else if mark.fret === 0 && mark.role}
      <circle class="dot {mark.role}" cx={mark.x} cy="20" r="9" />
      <text class="finger {mark.role}" x={mark.x} y="24">{mark.finger}</text>
    {:else if mark.fret === 0}
      <circle class="open" cx={mark.x} cy="20" r="5" />
    {:else if typeof mark.fret === "number" && !mark.hidden}
      <circle class="ink dot {mark.role ?? ''}" cx={mark.x} cy={yFor(mark.fret)} r="9" />
      {#if mark.finger}
        <text class="finger {mark.role ?? ''}" x={mark.x} y={yFor(mark.fret) + 4}>{mark.finger}</text>
      {/if}
    {/if}
  {/each}

  {#if showNotes}
    {#each stringNotes as note, i (i)}
      {#if note}
        <text class="muted note" x={LEFT + i * GAP_X} y={bottom + 22}>{prettyName(note)}</text>
      {/if}
    {/each}
  {/if}
</svg>

<style>
  .chord-diagram {
    display: block;
    width: 100%;
    height: auto;
    color: var(--ink);
    overflow: visible;
  }

  line {
    stroke: currentColor;
    stroke-width: 1;
  }

  .halo {
    fill: var(--accent);
    opacity: 0;
    transform-box: fill-box;
    transform-origin: center;
    pointer-events: none;
  }

  .nut,
  .ink {
    fill: currentColor;
  }

  .open,
  .mute {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.5;
    stroke-linecap: round;
  }

  .mute {
    stroke: var(--ink-muted);
  }

  .finger {
    fill: var(--on-inverse);
    font-family: var(--font-display);
    font-size: 11px;
    font-weight: 600;
    text-anchor: middle;
  }

  .dot.root {
    fill: var(--surface-inverse);
  }

  .dot.chord {
    fill: var(--accent);
  }

  .finger.chord {
    fill: var(--on-accent);
  }

  .muted {
    fill: var(--ink-muted);
    font-family: var(--font-body);
    font-size: 12px;
  }

  .note {
    text-anchor: middle;
  }
</style>
