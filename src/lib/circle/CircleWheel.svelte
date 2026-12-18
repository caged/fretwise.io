<script>
  /**
   * The circle of fifths. The ring of keys turns so the picked key sits on
   * top; the outlined slice at the top never moves, so its numerals always
   * name the chords of the key on top. Majors on the outer ring, relative
   * minors on the inner ring.
   */
  import { prettyName } from "$lib/theory.js";
  import { CIRCLE_KEYS } from "$lib/circle.js";

  /**
   * @type {{
   *   index: number,
   *   mode: "major"|"minor",
   *   rotation: number,
   *   title: string,
   *   subtitle: string,
   *   onpick: (index: number, mode: "major"|"minor") => void,
   * }}
   */
  let { index, mode, rotation, title, subtitle, onpick } = $props();

  // Geometry in the SVG's own units: a 600 × 600 circle with 30 units of
  // margin each side for the numerals.
  const C = 300;
  const R_OUT = 290;
  const R_MID = 206;
  const R_IN = 138;
  const VIEW = 660;
  const MARGIN = 30;

  const point = (r, deg) => {
    const t = (deg * Math.PI) / 180;
    return [C + r * Math.sin(t), C - r * Math.cos(t)];
  };

  function sector(r0, r1, a0, a1) {
    const [x0, y0] = point(r1, a0);
    const [x1, y1] = point(r1, a1);
    const [x2, y2] = point(r0, a1);
    const [x3, y3] = point(r0, a0);
    return `M${x0} ${y0}A${r1} ${r1} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 0 0 ${x3} ${y3}Z`;
  }

  /** Where a label sits, in percent of the box, so the HTML layer scales with the SVG. */
  const place = (r, deg) => {
    const [x, y] = point(r, deg);
    return `left: ${((x + MARGIN) / VIEW) * 100}%; top: ${((y + MARGIN) / VIEW) * 100}%`;
  };

  const DIM_AT = point(R_IN - 16, 60);
  const ring = Array.from({ length: 12 }, (_, k) => k * 30);
  const isMajor = $derived(mode === "major");
  // The dashed cell two steps clockwise holds the key's diminished chord
  // (vii° of the major, ii° of its relative minor): same root, so show it as °.
  const dimIndex = $derived((index + 2) % 12);
  const numerals = $derived(
    isMajor
      ? { outer: ["IV", "I", "V"], inner: ["ii", "vi", "iii"], dim: "vii°" }
      : { outer: ["VI", "III", "VII"], inner: ["iv", "i", "v"], dim: "ii°" },
  );
</script>

<div class="wheel" style="--turn: {rotation}deg">
  <svg viewBox="-{MARGIN} -{MARGIN} {VIEW} {VIEW}" aria-hidden="true">
    {#each ring as deg (deg)}
      <path class="cell" d={sector(R_MID, R_OUT, deg - 15, deg + 15)} />
      <path class="cell" d={sector(R_IN, R_MID, deg - 15, deg + 15)} />
    {/each}

    <!-- the fixed slice: the key on top and its neighbours -->
    {#each [-1, 0, 1] as k (k)}
      <path class="lit" class:is-home={isMajor && k === 0} d={sector(R_MID, R_OUT, k * 30 - 15, k * 30 + 15)} />
      <path class="lit" class:is-home={!isMajor && k === 0} d={sector(R_IN, R_MID, k * 30 - 15, k * 30 + 15)} />
    {/each}
    <path class="dim" d={sector(R_IN + 4, R_MID - 4, 47, 73)} />
    <path class="slice" d={sector(R_IN, R_OUT, -45, 45)} />

    {#each [-1, 0, 1] as k, j (k)}
      {@const [ox, oy] = point(R_OUT + 18, k * 30)}
      {@const [ix, iy] = point(R_IN - 16, k * 30)}
      <text class="numeral" x={ox} y={oy + 5}>{numerals.outer[j]}</text>
      <text class="numeral small" x={ix} y={iy + 5}>{numerals.inner[j]}</text>
    {/each}
    <text class="numeral small" x={DIM_AT[0]} y={DIM_AT[1] + 5}>{numerals.dim}</text>
  </svg>

  <div class="turn">
    {#each CIRCLE_KEYS as key (key.index)}
      {@const deg = key.index * 30}
      <button
        type="button"
        class="key major"
        style={place(248, deg)}
        aria-label="{prettyName(key.major)} major, {key.signature.label.toLowerCase()}"
        aria-pressed={isMajor && key.index === index}
        onclick={() => onpick(key.index, "major")}>
        <span class="key-name">{prettyName(key.major)}</span>
        <span class="key-sig">{key.signature.short}</span>
      </button>
      {@const dim = key.index === dimIndex}
      <button
        type="button"
        class="key minor"
        class:is-dim={dim}
        style={place(172, deg)}
        aria-label="{prettyName(key.minor.slice(0, -1))} minor{dim ? `, the ${numerals.dim} chord here is ${prettyName(key.minor.slice(0, -1))} diminished` : ''}"
        aria-pressed={!isMajor && key.index === index}
        onclick={() => onpick(key.index, "minor")}
        >{dim ? `${prettyName(key.minor.slice(0, -1))}°` : prettyName(key.minor)}</button>
    {/each}
  </div>

  <div class="centre" aria-live="polite">
    <span class="centre-title">{title}</span>
    <span class="fw-muted">{subtitle}</span>
  </div>
</div>

<style>
  .wheel {
    --ease: cubic-bezier(0.3, 0.7, 0.2, 1);
    position: relative;
    width: 100%;
    max-width: 480px;
    aspect-ratio: 1;
    container-type: inline-size;
    /* the turned label layer is a rotated square whose corners poke out */
    overflow: clip;
  }

  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
  }

  .cell {
    fill: var(--surface);
    stroke: var(--line);
    stroke-width: 1;
  }

  .lit {
    fill: var(--accent-soft);
    stroke: var(--surface);
    stroke-width: 2;
    transition: fill 300ms;
  }

  .lit.is-home {
    fill: var(--accent);
  }

  .dim {
    fill: none;
    stroke: var(--accent);
    stroke-width: 1.5;
    stroke-dasharray: 5 4;
  }

  .slice {
    fill: none;
    stroke: var(--ink);
    stroke-width: 1.5;
  }

  .numeral {
    fill: var(--accent-ink);
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 600;
    text-anchor: middle;
  }

  .numeral.small {
    font-size: 13px;
  }

  /* The ring of labels turns; each label turns back so its text stays upright. */
  .turn {
    position: absolute;
    inset: 0;
    transform: rotate(var(--turn));
    transition: transform 700ms var(--ease);
  }

  .key {
    position: absolute;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    transform: translate(-50%, -50%) rotate(calc(-1 * var(--turn)));
    transition: transform 700ms var(--ease);
    padding: 0;
    border: 0;
    border-radius: 10px;
    background: transparent;
    color: var(--ink);
    font-family: var(--font-display);
    font-weight: 600;
    cursor: pointer;
  }

  .key:hover {
    background: rgb(0 0 0 / 0.04);
  }

  .key:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .key.major {
    width: 12.5cqi;
    height: 10.5cqi;
  }

  .key-name {
    font-size: max(15px, 4.2cqi);
    line-height: 1.15;
  }

  .key-sig {
    font-size: max(10px, 2.3cqi);
    line-height: 1.2;
    font-weight: 500;
    color: var(--ink-body);
  }

  /* The picked key sits on the solid orange cell. */
  .key[aria-pressed="true"],
  .key[aria-pressed="true"] .key-sig {
    color: var(--on-accent);
  }

  .key.minor {
    width: 10cqi;
    height: 7cqi;
    font-size: max(12px, 3.1cqi);
  }

  .centre {
    position: absolute;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 34%;
    text-align: center;
    pointer-events: none;
  }

  .centre-title {
    font-family: var(--font-display);
    font-size: max(16px, 4.6cqi);
    line-height: 1.2;
    font-weight: 600;
    color: var(--ink);
  }

  @media (prefers-reduced-motion: reduce) {
    .turn,
    .key,
    .lit {
      transition: none;
    }
  }
</style>
