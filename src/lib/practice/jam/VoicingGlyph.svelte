<script>
  /**
   * A small neck sketch for a voicing style in the Voicing menu: where on
   * the neck the shapes sit and how many strings they use. High e is on top.
   */

  /** @type {{ style: string }} */
  let { style } = $props();

  const FRETS = 6;
  const NUT = 6;
  const FRET_W = 12;
  const yFor = (string) => 6 + string * 7; // 0 = high e … 5 = low E
  const xFor = (fret) => NUT + (fret - 0.5) * FRET_W;

  /** Dots as [string, fret, opacity]. */
  const triad = (top, fret, opacity = 1) => [
    [top + 2, fret, opacity],
    [top + 1, fret + 1, opacity],
    [top, fret, opacity],
  ];

  const SHAPES = {
    // C major in first position: open strings ring, the nut is in play.
    open: { nut: true, opens: [0, 2], muted: [5], dots: [[4, 3], [3, 2], [1, 1]] },
    // An E-shape barre further up.
    barre: { bar: { fret: 2, from: 0, to: 5 }, dots: [[2, 3], [3, 4], [4, 4]] },
    // One triad walking down through the string sets as it climbs the neck.
    triads: { dots: [...triad(0, 1), ...triad(1, 3, 0.45), ...triad(2, 5, 0.2)] },
    // Three positions of one triad on the top strings.
    inversions: {
      dots: [
        [2, 1], [1, 2], [0, 1],
        [2, 4], [1, 4], [0, 3],
        [2, 6], [1, 5], [0, 5],
      ],
    },
    // An open shape at the nut and a triad up the neck.
    mix: { nut: true, opens: [0], dots: [[4, 2], [3, 2], ...triad(0, 4)] },
  };

  const shape = $derived(SHAPES[style] ?? SHAPES.open);
</script>

<svg class="glyph" viewBox="0 0 {NUT + FRETS * FRET_W + 2} 48" width="80" height="48" aria-hidden="true">
  {#each Array(FRETS + 1) as _, f (f)}
    <line class="fret" class:nut={f === 0 && shape.nut} x1={NUT + f * FRET_W} y1={yFor(0)} x2={NUT + f * FRET_W} y2={yFor(5)} />
  {/each}
  {#each Array(6) as _, s (s)}
    <line class="string" x1={NUT} y1={yFor(s)} x2={NUT + FRETS * FRET_W} y2={yFor(s)} />
  {/each}
  {#if shape.bar}
    <rect class="dot" x={xFor(shape.bar.fret) - 2.5} y={yFor(shape.bar.from) - 3} width="5" height={yFor(shape.bar.to) - yFor(shape.bar.from) + 6} rx="2.5" />
  {/if}
  {#each shape.opens ?? [] as s (s)}
    <circle class="open" cx="2.5" cy={yFor(s)} r="2" />
  {/each}
  {#each shape.muted ?? [] as s (s)}
    <path class="muted" d="M0.5 {yFor(s) - 2}l4 4m0 -4l-4 4" />
  {/each}
  {#each shape.dots as [s, f, opacity = 1], i (i)}
    <circle class="dot" cx={xFor(f)} cy={yFor(s)} r="3" opacity={opacity} />
  {/each}
</svg>

<style>
  .glyph {
    display: block;
    overflow: visible;
  }

  .string {
    stroke: var(--line-strong);
    stroke-width: 1;
  }

  .fret {
    stroke: var(--line-control);
    stroke-width: 1;
  }

  .fret.nut {
    stroke: var(--ink);
    stroke-width: 2.5;
  }

  .dot {
    fill: var(--ink);
  }

  .open {
    fill: none;
    stroke: var(--ink);
    stroke-width: 1;
  }

  .muted {
    stroke: var(--ink-muted);
    stroke-width: 1;
    stroke-linecap: round;
  }
</style>
