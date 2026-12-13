<script>
  /**
   * One block's tempo over the last couple of weeks: the latest tempo as a
   * big number and a bar per day under it. Days off leave a gap. Hover or
   * focus a day for its date and tempo.
   */
  let { title, points = [] } = $props();

  const W = 280;
  const H = 72;
  const GAP = 2;

  const logged = $derived(points.filter((p) => p.bpm !== null));
  const latest = $derived(logged.at(-1) ?? null);
  const first = $derived(logged[0] ?? null);
  const change = $derived(latest && first && latest !== first ? latest.bpm - first.bpm : null);
  const top = $derived(Math.max(60, ...logged.map((p) => p.bpm)) * 1.1);
  const slot = $derived(W / Math.max(1, points.length));
  const barW = $derived(Math.max(4, slot - GAP * 2));

  let hover = $state(-1);

  const dateLabel = (day) =>
    new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  const height = (bpm) => Math.max(4, (bpm / top) * H);
</script>

<figure class="chart">
  <figcaption>
    <span class="fw-label">{title}</span>
    {#if latest}
      <span class="value"><b>{latest.bpm}</b> BPM</span>
      {#if change !== null}
        <span class="fw-muted change">{change >= 0 ? "+" : "−"}{Math.abs(change)} in {points.length} days</span>
      {/if}
    {:else}
      <span class="fw-muted empty">No tempo logged yet</span>
    {/if}
  </figcaption>

  <div class="plot">
    <svg viewBox="0 0 {W} {H + 1}" role="img" aria-label="{title}, tempo by day">
      <line class="base" x1="0" x2={W} y1={H + 0.5} y2={H + 0.5} />
      {#each points as point, i (point.day)}
        {#if point.bpm !== null}
          {@const h = height(point.bpm)}
          {@const x = i * slot + (slot - barW) / 2}
          <path
            class="bar"
            class:latest={point === latest}
            class:dim={hover >= 0 && hover !== i}
            d="M{x},{H} V{H - h + 4} Q{x},{H - h} {x + 4},{H - h} H{x + barW - 4} Q{x + barW},{H - h} {x + barW},{H - h + 4} V{H} Z" />
        {/if}
        <rect
          class="hit"
          x={i * slot}
          y="0"
          width={slot}
          height={H + 1}
          role="presentation"
          onpointerenter={() => (hover = i)}
          onpointerleave={() => (hover = -1)} />
      {/each}
    </svg>
    {#if hover >= 0 && points[hover]}
      <div class="tip" style="left: {((hover + 0.5) / points.length) * 100}%">
        <span>{dateLabel(points[hover].day)}</span>
        <b>{points[hover].bpm === null ? "Not logged" : `${points[hover].bpm} BPM`}</b>
      </div>
    {/if}
  </div>

  <table class="visually-hidden">
    <caption>{title}</caption>
    <thead><tr><th>Day</th><th>BPM</th></tr></thead>
    <tbody>
      {#each logged as point (point.day)}
        <tr><td>{dateLabel(point.day)}</td><td>{point.bpm}</td></tr>
      {/each}
    </tbody>
  </table>
</figure>

<style>
  .chart {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    margin: 0;
    padding: var(--space-4) var(--space-6) var(--space-6);
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--surface);
  }

  figcaption {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-1) var(--space-3);
  }

  figcaption .fw-label {
    flex: 1 1 100%;
  }

  .value {
    color: var(--ink-muted);
    font-size: 13px;
  }

  .value b {
    font-family: var(--font-display);
    font-size: 28px;
    line-height: 32px;
    font-weight: 600;
    color: var(--ink);
    font-variant-numeric: tabular-nums;
  }

  .change,
  .empty {
    font-size: 13px;
  }

  .plot {
    position: relative;
  }

  svg {
    display: block;
    width: 100%;
    height: auto;
    overflow: visible;
  }

  .base {
    stroke: var(--line-strong);
    stroke-width: 1;
  }

  .bar {
    fill: var(--line-control);
    transition: opacity 120ms ease;
  }

  .bar.latest {
    fill: var(--data-1);
  }

  .bar.dim {
    opacity: 0.45;
  }

  .hit {
    fill: transparent;
  }

  .tip {
    position: absolute;
    bottom: calc(100% + 6px);
    transform: translateX(-50%);
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: var(--space-1) var(--space-2);
    border-radius: var(--radius-sm);
    background: var(--surface-inverse);
    color: var(--on-inverse);
    font-size: 12px;
    line-height: 16px;
    white-space: nowrap;
    pointer-events: none;
  }

  .tip b {
    font-weight: 600;
  }

  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
</style>
