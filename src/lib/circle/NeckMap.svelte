<script>
  /**
   * A key's notes on a standard-tuned neck, open strings to the 12th fret.
   * The home note is filled black and the relative key's home note orange,
   * so switching between a key and its relative minor moves only the colour:
   * the dots themselves stay put.
   */
  import { prettyName } from "$lib/theory.js";
  import { neckNotes } from "$lib/circle.js";
  import { Note } from "tonal";

  /** @type {{ scale: string[], home: string, relativeHome: string, label: string }} */
  let { scale, home, relativeHome, label } = $props();

  const FRETS = 12;
  const NAMES = ["e", "B", "G", "D", "A", "E"];
  const LEFT = 40;
  const WIDTH = 1060;
  const TOP = 18;
  const GAP = 26;
  const FRET_W = (WIDTH - LEFT) / (FRETS + 0.8);

  const fretLine = (f) => LEFT + (f + 0.6) * FRET_W;
  const dotX = (f) => LEFT + (f === 0 ? 0.3 : f + 0.1) * FRET_W;
  const height = TOP + 5 * GAP + 34;

  const notes = $derived(neckNotes(scale, FRETS));
  const homeChroma = $derived(Note.chroma(home));
  const relativeChroma = $derived(Note.chroma(relativeHome));
</script>

<div class="scroll">
  <svg viewBox="0 0 {WIDTH} {height}" role="img" aria-label={label}>
    {#each Array.from({ length: FRETS + 1 }, (_, f) => f) as f (f)}
      <line class="fret" class:nut={f === 0} x1={fretLine(f)} x2={fretLine(f)} y1={TOP} y2={TOP + 5 * GAP} />
    {/each}
    {#each NAMES as name, s (s)}
      <line class="string" x1={LEFT} x2={WIDTH} y1={TOP + s * GAP} y2={TOP + s * GAP} />
      <text class="label" x="12" y={TOP + s * GAP + 4}>{name}</text>
    {/each}
    {#each [3, 5, 7, 9, 12] as f (f)}
      <text class="label marker" x={dotX(f)} y={TOP + 5 * GAP + 26}>{f}</text>
    {/each}
    {#each notes as n (`${n.string}-${n.fret}`)}
      <g
        class="dot"
        class:is-home={n.chroma === homeChroma}
        class:is-relative={n.chroma === relativeChroma}
        transform="translate({dotX(n.fret)} {TOP + n.string * GAP})">
        <circle r="11" />
        <text y="3.5">{prettyName(n.note)}</text>
      </g>
    {/each}
  </svg>
</div>

<style>
  .scroll {
    overflow-x: auto;
  }

  svg {
    display: block;
    width: 100%;
    min-width: 720px;
    height: auto;
  }

  .fret {
    stroke: var(--line-strong);
    stroke-width: 1;
  }

  .fret.nut {
    stroke: var(--ink);
    stroke-width: 3;
  }

  .string {
    stroke: var(--line-control);
    stroke-width: 1;
  }

  .label {
    fill: var(--ink-muted);
    font-family: var(--font-body);
    font-size: 12px;
  }

  .marker {
    text-anchor: middle;
  }

  .dot circle {
    fill: var(--surface);
    stroke: var(--line-control);
    stroke-width: 1;
    transition: fill 400ms, stroke 400ms;
  }

  .dot text {
    fill: var(--ink-body);
    font-family: var(--font-display);
    font-size: 10px;
    font-weight: 700;
    text-anchor: middle;
    transition: fill 400ms;
  }

  .dot.is-relative circle {
    fill: var(--accent);
    stroke: var(--accent);
  }

  .dot.is-relative text {
    fill: var(--on-accent);
  }

  .dot.is-home circle {
    fill: var(--surface-inverse);
    stroke: var(--surface-inverse);
  }

  .dot.is-home text {
    fill: var(--on-inverse);
  }

  @media (prefers-reduced-motion: reduce) {
    .dot circle,
    .dot text {
      transition: none;
    }
  }
</style>
