<script>
  import { page } from "$app/state";
  import { Note } from "tonal";
  import { replaceQuery } from "$lib/url.js";
  import { prettyName } from "$lib/theory.js";
  import { CIRCLE, explorerHref, keyView, shortestTurn } from "$lib/circle.js";
  import Button from "$lib/ui/Button.svelte";
  import CircleWheel from "$lib/circle/CircleWheel.svelte";
  import NoteCarousel from "$lib/circle/NoteCarousel.svelte";
  import NeckMap from "$lib/circle/NeckMap.svelte";

  const params = page.url.searchParams;

  /** The circle slot for a key in the URL, matched by pitch so C# finds D♭. */
  function slotFor(name) {
    const chroma = Note.chroma(name ?? "");
    const found = CIRCLE.findIndex((tonic) => Note.chroma(tonic) === chroma);
    return found;
  }

  // ?key= names the major key on top; ?mode=minor shows its relative minor.
  const startMode = params.get("mode") === "minor" ? "minor" : "major";
  const startSlot = slotFor(params.get("key"));
  let index = $state(startSlot >= 0 ? startSlot : 1);
  let mode = $state(startMode);
  // Total turn of the ring in degrees. It keeps counting past 360 so each
  // turn animates the short way from wherever the ring is.
  let rotation = $state(-(startSlot >= 0 ? startSlot : 1) * 30);

  const view = $derived(keyView(index, mode));
  const signatureLine = $derived(
    view.signature.count ? `${view.signature.label}: ${view.signature.notes.map(prettyName).join(" ")}` : view.signature.label,
  );

  function pick(next, nextMode) {
    rotation -= shortestTurn(index, next) * 30;
    index = next;
    mode = nextMode;
  }

  $effect(() => {
    replaceQuery({ key: CIRCLE[index], mode: mode === "minor" ? "minor" : null });
  });

  const modeOptions = $derived([
    { value: "major", label: `${prettyName(CIRCLE[index])} major` },
    { value: "minor", label: `${prettyName(keyView(index, "minor").home)} minor` },
  ]);

  const strongLine = $derived.by(() => {
    const s = view.strong;
    const p = prettyName;
    return mode === "major"
      ? `${p(s.from)} → ${p(s.to)}, V to I: one step counter-clockwise, the pull home. ii–V–I walks two of those steps: ${p(s.two)} → ${p(s.from)} → ${p(s.to)}.`
      : `${p(s.from)} → ${p(s.to)}, v to i, is the same one step back. Play it as ${p(s.dominant)} → ${p(s.to)} for a stronger pull.`;
  });
</script>

<svelte:head>
  <title>Circle of fifths · {prettyName(view.title)} · Fretwise</title>
  <meta
    name="description"
    content="The circle of fifths for guitar: key signatures, relative minors, the chords in each key and the keys next door." />
</svelte:head>

<section class="hero">
  <h1 class="fw-display">Circle of fifths</h1>
  <p class="fw-lead">
    Twelve keys, each a fifth from the next. Neighbours share all but one note, so the circle is a map of which keys and
    chords belong together. Pick a key to turn it to the top.
  </p>
</section>

<section class="top" aria-label="Circle and key">
  <CircleWheel
    {index}
    {mode}
    {rotation}
    title={prettyName(view.title)}
    subtitle={view.signature.count ? view.signature.label : "no sharps or flats"}
    onpick={pick} />

  <div class="key">
    <h2 class="key-title">{prettyName(view.title)}</h2>
    <p class="key-sig">{signatureLine}. <span class="fw-muted">Each step clockwise adds a sharp.</span></p>
    <div class="fw-field">
      <span class="fw-label" id="home-note">Home note</span>
      <div class="cs-seg" role="group" aria-labelledby="home-note">
        {#each modeOptions as option (option.value)}
          <button type="button" aria-pressed={mode === option.value} onclick={() => (mode = option.value)}>
            {option.label}
          </button>
        {/each}
      </div>
    </div>
    <div class="notes">
      <NoteCarousel
        majorScale={view.majorScale}
        scale={view.scale}
        {mode}
        home={view.home}
        relativeHome={view.relative.tonic}
        degrees={view.degrees} />
    </div>
    <p class="explain">
      {prettyName(view.title)} and {prettyName(view.relative.title)} share these seven notes. Switch the home note and the
      row turns, but the notes stay the same. On the neck below, the dots don't move; only the home note changes.
    </p>
    <p class="fw-muted small">
      In fifths order: {view.fifthsOrder.map(prettyName).join(" ")}, the outlined slice of the circle.
    </p>
  </div>
</section>

<section class="neck" aria-labelledby="neck-title">
  <div class="neck-head">
    <h2 id="neck-title" class="section-title">{prettyName(view.title)} on the neck</h2>
    <p class="legend fw-muted">
      <span class="swatch home"></span>{prettyName(view.home)}, home
      <span class="swatch relative"></span>{prettyName(view.relative.tonic)}, home of {prettyName(view.relative.title)}
    </p>
  </div>
  <NeckMap
    scale={view.scale}
    home={view.home}
    relativeHome={view.relative.tonic}
    label="{prettyName(view.title)} on the fretboard, open strings to the 12th fret, {prettyName(view.home)} marked as home" />
  <div class="neck-link">
    <Button variant="link" href={explorerHref(view.home, mode)}>Open in the scale explorer</Button>
  </div>
</section>

<section class="cards">
  <div class="card">
    <h3>Chords in the key</h3>
    <ul class="chords">
      {#each view.chords as chord, i (chord.name)}
        <li>
          <a class="chord" class:is-home={i === 0} href="/chords/{encodeURIComponent(chord.name)}">
            <span class="chord-name">{prettyName(chord.name.replace(/dim$/, "°"))}</span>
            <span class="chord-numeral">{chord.numeral}</span>
          </a>
        </li>
      {/each}
    </ul>
    <p class="fw-muted small">The shaded cells: three majors side by side, their minors underneath, the diminished just past.</p>
  </div>
  <div class="card">
    <h3>Next-door keys</h3>
    <div class="related">
      {#each view.related as key (`${key.index}-${key.mode}`)}
        <button type="button" class="fw-toggle" aria-pressed="false" onclick={() => pick(key.index, key.mode)}>
          {prettyName(key.name)}
        </button>
      {/each}
    </div>
    <p class="fw-muted small">One note away from {prettyName(view.title)}. Easiest to borrow a chord from or move to.</p>
  </div>
  <div class="card">
    <h3>The strongest move</h3>
    <p class="body">{strongLine}</p>
  </div>
</section>

<style>
  .hero {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    padding-top: var(--space-16);
  }

  .top {
    display: grid;
    grid-template-columns: minmax(0, 480px) minmax(0, 1fr);
    gap: var(--space-12);
    align-items: start;
    margin-top: var(--space-12);
  }

  @media (max-width: 900px) {
    .top {
      grid-template-columns: minmax(0, 1fr);
      justify-items: center;
    }

    .key {
      justify-self: stretch;
    }
  }

  .key {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    min-width: 0;
    padding-top: var(--space-4);
  }

  .key-title {
    margin: 0;
    font-family: var(--font-display);
    font-size: 40px;
    line-height: 44px;
    font-weight: 600;
    letter-spacing: -1px;
    color: var(--ink);
  }

  .key-sig,
  .explain,
  .body {
    margin: 0;
    font-size: 16px;
    line-height: 24px;
    color: var(--ink-body);
  }

  .small {
    margin: 0;
    font-size: 14px;
    line-height: 20px;
  }

  .notes {
    margin-top: var(--space-4);
  }

  .neck {
    margin-top: var(--space-12);
    padding: var(--space-6);
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
  }

  .neck-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-4);
    margin-bottom: var(--space-4);
  }

  .section-title {
    margin: 0;
    font-family: var(--font-display);
    font-size: 22px;
    line-height: 24px;
    font-weight: 600;
    letter-spacing: -0.5px;
    color: var(--ink);
  }

  .legend {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    margin: 0;
    font-size: 14px;
  }

  .swatch {
    display: inline-block;
    width: 12px;
    height: 12px;
    border-radius: 50%;
  }

  .swatch.home {
    background: var(--surface-inverse);
  }

  .swatch.relative {
    margin-left: var(--space-3);
    background: var(--accent);
  }

  .neck-link {
    margin-top: var(--space-4);
  }

  .cards {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: var(--space-4);
    margin-top: var(--space-6);
  }

  .card {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding: var(--space-6);
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
  }

  h3 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 18px;
    line-height: 22px;
    font-weight: 600;
    color: var(--ink);
  }

  .chords {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .chord {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 52px;
    padding: 6px 8px;
    box-sizing: border-box;
    border-radius: var(--radius-sm);
    background: var(--accent-soft);
    color: var(--ink);
    text-decoration: none;
  }

  .chord.is-home {
    background: var(--accent);
    color: var(--on-accent);
  }

  .chord:hover {
    box-shadow: inset 0 0 0 1px var(--ink);
  }

  .chord:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .chord-name {
    font-family: var(--font-display);
    font-size: 16px;
    line-height: 20px;
    font-weight: 600;
  }

  .chord-numeral {
    font-family: var(--font-display);
    font-size: 12px;
    line-height: 14px;
    font-weight: 500;
  }

  .related {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
</style>
