<script>
  /**
   * The neck from the nut up, drawn sideways like tab (high e on top), with
   * the current triad's three dots and, ghosted, where the next one lands.
   * The dots slide to each new place, so the shape is seen moving.
   *
   * `voicing` and `next` are placed shapes from triads/drills.js. Dots
   * pulse when a note-on for `voicing.shape` arrives.
   */
  import { onNoteOn } from "../../noteEvents.js";
  import { pulseHalo } from "../../pulse.js";
  import { TOP_FRET } from "./drills.js";

  let { voicing = null, next = null, frets = TOP_FRET, label = "Fretboard" } = $props();

  const STRINGS = 6;
  const LEFT = 30;
  const TOP = 18;
  const FRET_W = 46;
  const STRING_GAP = 26;
  const right = $derived(LEFT + frets * FRET_W);
  const bottom = TOP + (STRINGS - 1) * STRING_GAP;
  const width = $derived(right + 14);
  const height = bottom + 34;

  const INLAYS = [3, 5, 7, 9, 15, 17, 19, 21];
  const NAMES = ["E", "A", "D", "G", "B", "e"];

  // String 0 is the low E, drawn at the bottom.
  const yFor = (string) => TOP + (STRINGS - 1 - string) * STRING_GAP;
  // A dot sits between its fret wire and the one before it.
  const xFor = (fret) => (fret === 0 ? LEFT - 14 : LEFT + (fret - 0.5) * FRET_W);

  const dots = $derived(
    (voicing?.notes ?? []).map((n) => ({ x: xFor(n.fret), y: yFor(n.string), label: n.label, role: n.role })),
  );
  const ghosts = $derived(
    next && next !== voicing ? next.notes.map((n) => ({ x: xFor(n.fret), y: yFor(n.string), label: n.label })) : [],
  );

  let svgEl = $state();

  $effect(() =>
    onNoteOn((event) => {
      if (!svgEl || !voicing || event.source !== voicing.shape) return;
      const halo = svgEl.querySelector(`[data-halo="${event.index}"]`);
      if (halo) pulseHalo(halo);
    }),
  );
</script>

<svg bind:this={svgEl} class="neck" viewBox="0 0 {width} {height}" role="img" aria-label={label}>
  {#each INLAYS.filter((f) => f <= frets) as fret (fret)}
    <circle class="inlay" cx={xFor(fret)} cy={(TOP + bottom) / 2} r="5" />
  {/each}
  {#if frets >= 12}
    <circle class="inlay" cx={xFor(12)} cy={TOP + STRING_GAP * 1.5} r="5" />
    <circle class="inlay" cx={xFor(12)} cy={bottom - STRING_GAP * 1.5} r="5" />
  {/if}

  <rect class="nut" x={LEFT - 2} y={TOP} width="4" height={bottom - TOP} />
  {#each Array(frets) as _, i (i)}
    <line class="fret" x1={LEFT + (i + 1) * FRET_W} y1={TOP} x2={LEFT + (i + 1) * FRET_W} y2={bottom} />
  {/each}
  {#each Array(STRINGS) as _, s (s)}
    <line class="string" x1={LEFT} y1={yFor(s)} x2={right} y2={yFor(s)} />
    <text class="name" x={LEFT - 16} y={yFor(s) + 4}>{NAMES[s]}</text>
  {/each}
  {#each [3, 5, 7, 9, 12, 15, 17].filter((f) => f <= frets) as fret (fret)}
    <text class="number" x={xFor(fret)} y={bottom + 24}>{fret}</text>
  {/each}

  {#each ghosts as ghost, i (i)}
    <g class="ghost" style="transform: translate({ghost.x}px, {ghost.y}px)">
      <circle r="9" />
      <text y="4">{ghost.label}</text>
    </g>
  {/each}

  {#each dots as dot, i (i)}
    <g class="dot {dot.role}" style="transform: translate({dot.x}px, {dot.y}px)">
      <circle class="halo" data-halo={i} r="11" />
      <circle r="11" />
      <text y="4">{dot.label}</text>
    </g>
  {/each}
</svg>

<style>
  .neck {
    display: block;
    width: 100%;
    height: auto;
    color: var(--ink);
    overflow: visible;
  }

  .string,
  .fret {
    stroke: currentColor;
    stroke-width: 1;
  }

  .fret {
    stroke: var(--line-strong);
  }

  .nut {
    fill: currentColor;
  }

  .inlay {
    fill: var(--surface-subtle);
  }

  .name,
  .number {
    fill: var(--ink-muted);
    font-family: var(--font-body);
    font-size: 11px;
    text-anchor: middle;
  }

  .dot,
  .ghost {
    transition: transform 260ms cubic-bezier(0.2, 0.7, 0.3, 1);
  }

  @media (prefers-reduced-motion: reduce) {
    .dot,
    .ghost {
      transition: none;
    }
  }

  .dot circle {
    fill: var(--accent);
  }

  .dot.root circle {
    fill: var(--surface-inverse);
  }

  .dot circle.halo {
    fill: var(--accent);
    opacity: 0;
    transform-box: fill-box;
    transform-origin: center;
    pointer-events: none;
  }

  text {
    font-family: var(--font-display);
    font-size: 11px;
    font-weight: 600;
    text-anchor: middle;
  }

  .dot text {
    fill: var(--on-accent);
  }

  .dot.root text {
    fill: var(--on-inverse);
  }

  .ghost circle {
    fill: var(--surface);
    stroke: var(--ink-muted);
    stroke-width: 1.25;
    stroke-dasharray: 3 2.5;
  }

  .ghost text {
    fill: var(--ink-muted);
  }
</style>
