<script>
  import { page } from "$app/state";
  import { goto } from "$app/navigation";
  import { Chord } from "tonal";
  import { tunings } from "$lib";
  import { replaceQuery } from "$lib/url.js";
  import { getChordFingerings, getChordVariations } from "$frets/chordFingerings.js";
  import { chordIndexForRoot, commonChordsForRoot } from "$frets/chordIndex.js";
  import Button from "$lib/ui/Button.svelte";
  import ChordCard from "$lib/ui/ChordCard.svelte";
  import SectionHeader from "$lib/ui/SectionHeader.svelte";
  import Segmented from "$lib/ui/Segmented.svelte";
  import { ROOTS, normalizeChordInput, prettyName, rootSpelling } from "$lib/theory.js";

  const params = page.url.searchParams;
  let root = $state(rootSpelling(params.get("root") ?? "") ?? "C");
  const tuning = tunings.has(params.get("tuning")) ? params.get("tuning") : "Standard";
  const tuningNotes = tunings.get(tuning);
  const tuningQuery = tuning === "Standard" ? "" : `?tuning=${encodeURIComponent(tuning)}`;

  let query = $state("");
  let searchError = $state("");

  const rootOptions = ROOTS.map((r) => ({ value: r, label: prettyName(r) }));
  const prettyRoot = $derived(prettyName(root));
  const common = $derived(
    commonChordsForRoot(root).map((chord) => ({
      ...chord,
      positions: getChordVariations(chord.name, tuningNotes)?.positions ?? [],
    })),
  );
  const index = $derived(chordIndexForRoot(root));

  const chordHref = (name) => `/chords/${encodeURIComponent(name)}${tuningQuery}`;

  $effect(() => {
    replaceQuery({ root, tuning: tuning === "Standard" ? null : tuning });
  });

  function openChord(event) {
    event.preventDefault();
    const name = normalizeChordInput(query);
    if (!name) {
      searchError = "Type a chord name first, like C♯m7 or Gsus4.";
      return;
    }
    if (!getChordFingerings(name) && Chord.get(name).empty) {
      searchError = `We couldn't read “${query.trim()}” as a chord. Try a name like C♯m7, Gsus4 or B♭/D.`;
      return;
    }
    searchError = "";
    goto(chordHref(name));
  }
</script>

<svelte:head>
  <title>Chords · Fretwise</title>
  <meta name="description" content="Guitar chord shapes for every root and chord type" />
</svelte:head>

<section class="fw-hero hero">
  <div class="fw-hero__main">
    <h1 class="fw-display">Chords</h1>
    <p class="fw-lead">Choose a root and a chord to see every position on the neck and hear how it sounds.</p>
  </div>
  <form role="search" class="find" onsubmit={openChord}>
    <label for="find" class="fw-label">Find a chord</label>
    <div class="find-row">
      <input
        id="find"
        class="fw-input"
        type="text"
        autocomplete="off"
        spellcheck="false"
        placeholder="C♯m7, Gsus4, B♭/D"
        aria-describedby={searchError ? "find-error" : undefined}
        aria-invalid={searchError ? "true" : undefined}
        bind:value={query} />
      <Button variant="primary" size="lg" type="submit">Open chord</Button>
    </div>
    {#if searchError}<p id="find-error" class="find-error" role="alert">{searchError}</p>{/if}
  </form>
</section>

<div class="roots">
  <span class="fw-label">Root</span>
  <Segmented class="root-picker" options={rootOptions} bind:value={root} label="Root note" />
</div>

<section class="common">
  <SectionHeader title="Common {prettyRoot} chords" />
  <div class="fw-card-grid">
    {#each common as chord (chord.name)}
      <ChordCard
        chordName={chord.name}
        shape={chord.positions[0] ?? null}
        eyebrow={chord.label}
        href={chordHref(chord.name)}>
        {chord.positions.length} position{chord.positions.length === 1 ? "" : "s"}
      </ChordCard>
    {/each}
  </div>
</section>

<section class="fw-section">
  <SectionHeader title="Every {prettyRoot} chord" lead="{index.total} chord types for {prettyRoot}, grouped by family." />
  <div class="families">
    {#each index.families as family (family.id)}
      <div class="family">
        <h3>{family.title} <span>{family.chords.length}</span></h3>
        <ul>
          {#each family.chords as chord (chord.suffix)}
            <li><a class="fw-link" href={chordHref(chord.name)}>{prettyName(chord.name)}</a></li>
          {/each}
        </ul>
      </div>
    {/each}
  </div>
</section>

<style>
  .hero {
    padding-top: var(--space-16);
  }

  .find {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    flex: 0 1 440px;
    min-width: 280px;
  }

  .find-row {
    display: flex;
    gap: var(--space-3);
    align-items: center;
  }

  .find-error {
    margin: 0;
    font-size: 14px;
    line-height: 20px;
    color: var(--danger);
  }

  .roots {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    margin-top: var(--space-16);
    padding: var(--space-6) 0;
    border-top: 1px solid var(--line);
    border-bottom: 1px solid var(--line);
  }

  .roots :global(.root-picker) {
    gap: var(--space-1);
  }

  .roots :global(.root-picker button) {
    min-width: 52px;
  }

  .common {
    margin-top: var(--space-16);
  }

  .families {
    display: flex;
    flex-direction: column;
    gap: var(--space-12);
    margin-top: var(--space-8);
  }

  .family {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }

  h3 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 22px;
    line-height: 24px;
    font-weight: 600;
    letter-spacing: -0.5px;
    color: var(--ink);
  }

  h3 span {
    font-family: var(--font-body);
    font-size: 14px;
    font-weight: 400;
    letter-spacing: 0;
    color: var(--ink-muted);
  }

  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
    column-gap: var(--space-6);
  }

  li {
    border-top: 1px solid var(--line);
  }

  li a {
    display: block;
    padding: 10px 0;
  }
</style>
