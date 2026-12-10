<script>
  import { getContext } from "svelte";
  import { page } from "$app/state";
  import { tunings } from "$lib";
  import { replaceQuery } from "$lib/url.js";
  import { getChordVariations } from "$frets/chordFingerings.js";
  import { relatedChords } from "$frets/chordIndex.js";
  import Button from "$lib/ui/Button.svelte";
  import ChordCard from "$lib/ui/ChordCard.svelte";
  import NoteDots from "$lib/ui/NoteDots.svelte";
  import SectionHeader from "$lib/ui/SectionHeader.svelte";
  import SelectField from "$lib/ui/SelectField.svelte";
  import Tile from "$lib/ui/Tile.svelte";
  import {
    countWord,
    describeChord,
    keysForChord,
    positionTitle,
    positionsPhrase,
    prettyName,
    rootSpelling,
    spellMidi,
    stringNotes,
  } from "$lib/theory.js";

  let { data } = $props();

  const { player } = getContext("app");

  const initialTuning = page.url.searchParams.get("tuning");
  let tuning = $state(tunings.has(initialTuning) ? initialTuning : "Standard");

  const chordName = $derived(data.chordName);
  const pretty = $derived(prettyName(chordName));
  const tuningNotes = $derived(tunings.get(tuning));
  const tuningQuery = $derived(tuning === "Standard" ? "" : `?tuning=${encodeURIComponent(tuning)}`);

  // Null for any chord with no chords-db entry: show the empty state.
  const variations = $derived(getChordVariations(chordName, tuningNotes));
  const positions = $derived(variations?.positions ?? []);
  const info = $derived(describeChord(chordName));

  // Tonal can't name every chords-db chord; fall back to the notes the first
  // shape actually sounds.
  const notes = $derived(
    info.notes.length ? info.notes : [...new Set(spellMidi(positions[0]?.midi ?? [], []))],
  );
  const intervals = $derived(info.notes.length ? info.intervals : []);

  const root = $derived(rootSpelling(info.tonic));
  const lead = $derived(
    [info.known ? `${info.spoken}: ${info.intervalPhrase}.` : "", positionsPhrase(positions, tuning)]
      .filter(Boolean)
      .join(" "),
  );

  const related = $derived(relatedChords(chordName));
  const keys = $derived(keysForChord(chordName));

  const tuningOptions = [...tunings.keys()].map((name) => ({ value: name, label: name }));

  $effect(() => {
    replaceQuery({ tuning: tuning === "Standard" ? null : tuning });
  });

  const chordHref = (name) => `/chords/${encodeURIComponent(name)}${tuningQuery}`;
  const keyHref = (key) =>
    `/?${new URLSearchParams({ tuning, key: key.tonic, scale: key.mode }).toString()}`;

  function playChord() {
    if (positions[0]?.midi) player.play(positions[0].midi, 15);
  }
</script>

<svelte:head>
  <title>{pretty} chord · Fretwise</title>
  <meta name="description" content="{pretty} chord shapes for guitar" />
</svelte:head>

<nav aria-label="Breadcrumb" class="crumbs">
  <a href="/chords{tuningQuery}">Chords</a>
  {#if root}
    <span aria-hidden="true">/</span>
    <a href="/chords?{new URLSearchParams({ root, ...(tuning === 'Standard' ? {} : { tuning }) })}">{prettyName(root)}</a>
  {/if}
  <span aria-hidden="true">/</span>
  <span aria-current="page">{pretty}</span>
</nav>

<section class="fw-hero hero">
  <div class="fw-hero__main">
    <p class="fw-eyebrow type">{info.typeLabel}</p>
    <h1 class="fw-display">{pretty}</h1>
    <p class="fw-lead">{lead}</p>
  </div>
  <div class="aside">
    {#if notes.length}
      <NoteDots {notes} intervals={intervals} title={intervals.length ? "Notes and intervals" : "Notes"} />
    {/if}
    <div class="controls">
      <SelectField id="tuning" label="Tuning" bind:value={tuning} options={tuningOptions} />
      <Button variant="gold" size="lg" disabled={!positions[0]?.midi} onclick={playChord}>Play chord</Button>
    </div>
  </div>
</section>

<section class="fw-section positions">
  <SectionHeader
    title="{countWord(positions.length)} position{positions.length === 1 ? '' : 's'}"
    lead="Numbers on the dots are fingers: 1 is your index finger. A bar across the strings is a barre." />
  {#if positions.length}
    <div class="fw-card-grid">
      {#each positions as shape, i (i)}
        {@const sounding = spellMidi(shape.midi, notes)}
        <ChordCard
          chordName={chordName}
          {shape}
          eyebrow="Position {i + 1}"
          title={positionTitle(shape)}
          diagramLabel="{pretty}, position {i + 1}: {positionTitle(shape)}"
          stringNotes={stringNotes(shape, tuningNotes, notes)}>
          {sounding.map(prettyName).join(" · ")} <span class="low-high">low to high</span>
        </ChordCard>
      {/each}
    </div>
  {:else}
    <p class="fw-notice empty">
      No shapes for {pretty} in {tuning === "Standard" ? "standard tuning" : `${tuning} tuning`}.
      {#if tuning !== "Standard"}Try standard tuning, or{:else}Try{/if}
      <a href="/chords">another chord</a>.
    </p>
  {/if}
</section>

{#if related.length}
  <section class="fw-section">
    <SectionHeader size="md" title="More {prettyName(root ?? info.tonic)} chords" />
    <div class="cs-grid tiles">
      {#each related as name (name)}
        <Tile href={chordHref(name)} label={prettyName(name)} />
      {/each}
    </div>
  </section>
{/if}

{#if keys.length}
  <section class="fw-section">
    <SectionHeader size="md" title="Keys that use {pretty}" lead="Open a key to see {pretty} in place on the fretboard." />
    <div class="keys">
      {#each keys as key (`${key.tonic}-${key.mode}`)}
        <a class="key" href={keyHref(key)}>
          <span class="key-name">{prettyName(key.tonic)} {key.mode}</span>
          <span class="fw-caption">{key.numeral} · {key.fn}</span>
        </a>
      {/each}
    </div>
  </section>
{/if}

<style>
  .crumbs {
    padding-top: var(--space-12);
    font-size: 14px;
    line-height: 20px;
    color: var(--ink-muted);
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-1);
  }

  .crumbs a {
    color: var(--ink-muted);
  }

  .crumbs a:hover {
    color: var(--ink);
  }

  .crumbs [aria-current="page"] {
    color: var(--ink);
  }

  .hero {
    padding-top: var(--space-6);
  }

  .type {
    color: var(--accent);
  }

  .aside {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
    flex: 0 1 auto;
  }

  .controls {
    display: flex;
    gap: var(--space-3);
    align-items: flex-end;
    flex-wrap: wrap;
  }

  .positions {
    margin-top: var(--space-16);
  }

  .low-high {
    color: var(--ink-muted);
  }

  .empty {
    margin-top: var(--space-8);
  }

  .tiles {
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    margin-top: var(--space-8);
  }

  .keys {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
    gap: var(--space-6);
    margin-top: var(--space-8);
  }

  .key {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    padding-top: var(--space-4);
    border-top: 1px solid var(--line);
    text-decoration: none;
  }

  .key:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .key-name {
    font-family: var(--font-display);
    font-size: 22px;
    line-height: 24px;
    font-weight: 600;
    letter-spacing: -0.5px;
    color: var(--ink);
  }

  .key:hover .key-name {
    color: var(--ink-body);
  }
</style>
