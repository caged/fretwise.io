<svelte:options namespace="svg" />

<script>
  /**
   * A fret number on a string, on a knockout so the string doesn't run
   * through it. `now` matches the knockout to the playing bar's tint;
   * `sounding` lights the note that is ringing.
   */
  import { knockWidth } from "./staff.js";

  let { x, y, fret, now = false, sounding = false } = $props();
</script>

<rect class="knockout" class:on-now={now} x={x - knockWidth(fret) / 2} y={y - 5.5} width={knockWidth(fret)} height="11" />
<text class="fret" class:is-sounding={sounding} {x} y={y + 4}>{fret}</text>

<style>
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

  .fret.is-sounding {
    fill: var(--accent-ink);
    font-weight: 700;
  }
</style>
