<script>
  /**
   * The circle of fifths shaded by how often each key is answered right:
   * majors outside, relative minors inside. Under 65% is solid orange,
   * 65–84% a soft tint, the rest (and keys not asked yet) plain.
   */
  import { prettyName } from "$lib/theory.js";
  import { MAJOR_TONICS, MINOR_TONICS } from "./questions.js";

  /** @type {{ accuracy: (keyId: string) => number | null, overall: number | null }} */
  let { accuracy, overall } = $props();

  const C = 220;

  function sector(r0, r1, a0, a1) {
    const pt = (r, a) => [C + r * Math.cos((a * Math.PI) / 180), C + r * Math.sin((a * Math.PI) / 180)];
    const [x0, y0] = pt(r1, a0);
    const [x1, y1] = pt(r1, a1);
    const [x2, y2] = pt(r0, a1);
    const [x3, y3] = pt(r0, a0);
    return `M${x0} ${y0}A${r1} ${r1} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 0 0 ${x3} ${y3}Z`;
  }

  function level(p) {
    if (p == null) return "none";
    if (p < 0.65) return "weak";
    if (p < 0.85) return "mid";
    return "good";
  }

  const rings = $derived(
    [
      { tonics: MAJOR_TONICS, scale: "major", r0: 138, r1: 212, size: 20, suffix: "" },
      { tonics: MINOR_TONICS, scale: "minor", r0: 74, r1: 138, size: 14, suffix: "m" },
    ].flatMap((ring) =>
      ring.tonics.map((tonic, i) => {
        const a = -90 + i * 30;
        const rm = (ring.r0 + ring.r1) / 2;
        return {
          id: `${tonic} ${ring.scale}`,
          d: sector(ring.r0, ring.r1, a - 15, a + 15),
          x: C + rm * Math.cos((a * Math.PI) / 180),
          y: C + rm * Math.sin((a * Math.PI) / 180) + ring.size * 0.36,
          size: ring.size,
          label: prettyName(tonic) + ring.suffix,
          level: level(accuracy(`${tonic} ${ring.scale}`)),
        };
      }),
    ),
  );

  const summary = $derived(
    overall == null
      ? "Circle of fifths. No answers yet."
      : `Circle of fifths shaded by accuracy. Weakest: ${rings
          .filter((r) => r.level === "weak")
          .map((r) => r.label)
          .join(", ") || "none"}.`,
  );
</script>

<svg viewBox="0 0 440 440" role="img" aria-label={summary}>
  {#each rings as seg (seg.id)}
    <path class="seg {seg.level}" d={seg.d} />
    <text class="lab {seg.level}" x={seg.x} y={seg.y} text-anchor="middle" font-size={seg.size}>{seg.label}</text>
  {/each}
  <circle cx={C} cy={C} r="74" class="hub" />
  <text x={C} y={C + 6} text-anchor="middle" class="pct">{overall == null ? "–" : `${Math.round(overall * 100)}%`}</text>
  <text x={C} y={C + 30} text-anchor="middle" class="sub">all keys</text>
</svg>

<style>
  svg {
    display: block;
    width: 100%;
    max-width: 440px;
    height: auto;
  }

  .seg {
    fill: var(--surface);
    stroke: var(--line-strong);
    stroke-width: 1;
  }

  .seg.weak {
    fill: var(--accent);
  }

  .seg.mid {
    fill: var(--accent-soft);
  }

  .lab {
    font-family: var(--font-display);
    font-weight: 600;
    fill: var(--ink-body);
  }

  .lab.weak {
    fill: var(--on-accent);
  }

  .lab.mid {
    fill: var(--ink);
  }

  .hub {
    fill: var(--surface-subtle);
    stroke: var(--line-strong);
  }

  .pct {
    font-family: var(--font-display);
    font-size: 36px;
    font-weight: 600;
    fill: var(--ink);
  }

  .sub {
    font-family: var(--font-body);
    font-size: 13px;
    fill: var(--ink-muted);
  }
</style>
