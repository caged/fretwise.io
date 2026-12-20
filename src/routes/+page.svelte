<script>
  import { page } from "$app/state";
  import { Scale } from "tonal";
  import { tunings } from "$lib";
  import { replaceQuery } from "$lib/url.js";
  import frets from "../frets";
  import { getChordVariations } from "$frets/chordFingerings.js";
  import { commonTriads } from "$frets/triads.js";
  import { cagedPositionMapping } from "$frets/system/patterns.js";
  import { oneBox } from "$frets/utils.js";
  import FretBoard, { cellKey } from "$lib/FretBoard.svelte";
  import PositionPlayer from "$lib/scale/PositionPlayer.svelte";
  import { wholeNeck } from "$lib/scale/wholeNeck.js";
  import ChordCard from "$lib/ui/ChordCard.svelte";
  import NoteDots from "$lib/ui/NoteDots.svelte";
  import SectionHeader from "$lib/ui/SectionHeader.svelte";
  import Segmented from "$lib/ui/Segmented.svelte";
  import SelectField from "$lib/ui/SelectField.svelte";
  import {
    ROOTS,
    capitalize,
    prettyName,
    scaleTriads,
    diminishedLast,
    tuningPhrase,
    withNoteLabels,
  } from "$lib/theory.js";

  const SCALES = [
    "major",
    "minor",
    "major pentatonic",
    "minor pentatonic",
    "dorian",
    "phrygian",
    "lydian",
    "mixolydian",
    "locrian",
    "blues",
    "harmonic minor",
    "melodic minor",
  ];
  const FRET_COUNT = 16; // open string plus 15 frets

  const params = page.url.searchParams;

  // State lives in the URL so any view can be shared or bookmarked.
  let tuning = $state(tunings.has(params.get("tuning")) ? params.get("tuning") : "Standard");
  let key = $state(params.get("key") || "C");
  let scale = $state(params.get("scale") || "minor");
  let system = $state(params.get("system") || "CAGED");
  let position = $state(parseInt(params.get("position") ?? "", 10) || 0);

  const scaleObj = $derived(Scale.get(`${key} ${scale}`));
  const tuningNotes = $derived(tunings.get(tuning));
  const noteCount = $derived(scaleObj.notes.length);

  // CAGED works for pentatonic and seven-note scales; the five pentatonic
  // boxes only for pentatonic scales. Anything else has no position system.
  const systems = $derived(noteCount === 5 ? ["CAGED", "Pentatonic"] : noteCount === 7 ? ["CAGED"] : []);
  const activeSystem = $derived(systems.includes(system) ? system : (systems[0] ?? null));

  const positionOptions = $derived.by(() => {
    if (activeSystem === "CAGED") {
      const byLetter = Object.fromEntries(Object.entries(cagedPositionMapping).map(([n, l]) => [l, Number(n)]));
      return [{ value: 0, label: "All" }, ..."CAGED".split("").map((l) => ({ value: byLetter[l], label: l }))];
    }
    if (activeSystem === "Pentatonic") {
      return [{ value: 0, label: "All" }, ...[1, 2, 3, 4, 5].map((n) => ({ value: n, label: String(n) }))];
    }
    return [];
  });
  const activePosition = $derived(activeSystem ? position : 0);

  // Chord shapes are standard tuning everywhere, matching the chord pages
  // they link to; the tuning picker only re-tunes the fretboard.
  const standardNotes = tunings.get("Standard");

  const fretData = $derived(frets(tuningNotes, FRET_COUNT, scaleObj));

  // Mark which scale notes fall inside the chosen position, if one is picked
  // and the system has data for this scale.
  const boardData = $derived.by(() => {
    if (!activePosition || !activeSystem) return fretData;
    const hasPositions = fretData.strings.some((string) =>
      string.some((note) => note.positions[activeSystem]?.length > 0),
    );
    if (!hasPositions) return fretData;
    return {
      ...fretData,
      count: fretData.count,
      tuning: fretData.tuning,
      strings: fretData.strings.map((notes) =>
        notes.map((note) => ({
          ...note,
          inPosition: !!note.interval && !!note.positions[activeSystem]?.includes(activePosition),
        })),
      ),
    };
  });

  // The picked position's notes in playing order: low string first, and up
  // the neck along each string. The board can show a position twice, an
  // octave apart; play just one box of it.
  const positionNotes = $derived(
    boardData === fretData
      ? []
      : oneBox(
          [...boardData.strings]
            .reverse()
            .flatMap((notes) => notes.filter((note) => note.inPosition && note.note.midi != null)),
        ),
  );

  // What the player plays: the picked position, or with "All" (or a scale
  // with no positions) the whole neck from the lowest root to the highest.
  const playerNotes = $derived(
    positionNotes.length
      ? positionNotes.map((note) => ({ midi: note.note.midi, cells: [cellKey(note)] }))
      : wholeNeck(fretData),
  );

  // The note the player is sounding, held lit on the board.
  let activeCell = $state(null);

  const triads = $derived(diminishedLast(scaleTriads(scaleObj)));

  // The Notes switch over the chord cards names each dot's note instead of
  // its finger or degree. The choice is kept for the next visit.
  const NOTES_STORE = "fretwise.chordNotes";
  let showNotes = $state(
    (() => {
      try {
        return localStorage.getItem(NOTES_STORE) === "1";
      } catch {
        return false;
      }
    })(),
  );

  $effect(() => {
    try {
      localStorage.setItem(NOTES_STORE, showNotes ? "1" : "0");
    } catch {
      // Storage can be off (private mode); the switch still works for this visit.
    }
  });

  // Each chord card swipes from its open shape to the triads on strings 3–1
  // and 4–2, for playing the key's chords as triads instead.
  const chordCards = $derived(
    triads.map((triad) => {
      const label = (s) => (showNotes ? withNoteLabels(s, standardNotes, triad.name) : s);
      const shape = label(getChordVariations(triad.name, standardNotes)?.positions?.[0] ?? null);
      const pretty = prettyName(triad.name);
      const triadSlides = commonTriads(triad.name).map((t) => ({
        shape: label(t.shape),
        chip: t.chip,
        label: `${pretty} triad, ${t.title.toLowerCase()}`,
      }));
      const slides = shape
        ? [{ shape, chip: "Open chord", label: `${pretty} chord diagram` }, ...triadSlides]
        : triadSlides;
      return { triad, shape, slides };
    }),
  );

  const title = $derived(`${prettyName(key)} ${scale}`);

  const tuningOptions = [...tunings.keys()].map((name) => ({ value: name, label: name }));
  const keyOptions = ROOTS.map((root) => ({ value: root, label: prettyName(root) }));
  const scaleOptions = SCALES.map((name) => ({ value: name, label: capitalize(name) }));
  const systemOptions = $derived(
    ["CAGED", "Pentatonic"].map((name) => ({ value: name, label: name, disabled: !systems.includes(name) })),
  );

  $effect(() => {
    replaceQuery({ tuning, key, scale, system: activeSystem, position: activePosition });
  });
</script>

<svelte:head>
  <title>{title} scale · Fretwise</title>
  <meta name="description" content="{title} scale for guitar, across the whole neck" />
</svelte:head>

<section class="fw-hero hero">
  <div class="fw-hero__main">
    <h1 class="fw-display">{title}</h1>
  </div>
  <NoteDots notes={scaleObj.notes} intervals={scaleObj.intervals} />
</section>

<form class="settings" aria-label="Scale settings" onsubmit={(e) => e.preventDefault()}>
  <SelectField id="tuning" label="Tuning" bind:value={tuning} options={tuningOptions} />
  <SelectField id="key" label="Key" bind:value={key} options={keyOptions} />
  <SelectField id="scale" label="Scale" bind:value={scale} options={scaleOptions} />
  {#if systems.length}
    <SelectField id="system" label="System" bind:value={system} options={systemOptions} />
    <div class="fw-field">
      <span class="fw-label" id="position-label">Position</span>
      <Segmented options={positionOptions} bind:value={position} label="{activeSystem} position" />
    </div>
  {/if}
  {#if playerNotes.length}
    <PositionPlayer notes={playerNotes} bind:active={activeCell} />
  {/if}
</form>

<div class="board">
  <FretBoard
    fretData={boardData}
    active={activeCell}
    label="Fretboard showing {title} across frets 0 to {FRET_COUNT - 1} in {tuningPhrase(tuning)}" />
</div>

<ul class="legend">
  <li><span class="fw-dot is-root swatch"></span>Root</li>
  <li><span class="fw-dot is-third swatch"></span>Third</li>
  <li><span class="fw-dot is-fifth swatch"></span>Fifth</li>
</ul>

{#if triads.length > 0}
  <section class="fw-section">
    <div class="chords-head">
      <SectionHeader
        title="Chords in {title}"
        lead="The seven chords built on each note of the scale. Play one to hear it, use the arrows or swipe to see it as a triad, or open it to see every position on the neck." />
      <label class="notes-switch">
        <input type="checkbox" class="fw-switch" bind:checked={showNotes} />
        Show notes
      </label>
    </div>
    <div class="fw-card-grid">
      {#each chordCards as { triad, shape, slides }, i (triad.name)}
        <ChordCard
          chordName={triad.name}
          {shape}
          {slides}
          eyebrow="{triad.numeral} · {triad.fn}"
          tone={i === 0 ? "gold" : undefined}
          href="/chords/{encodeURIComponent(triad.name)}">
          {triad.notes.map(prettyName).join(" · ")}
        </ChordCard>
      {/each}
    </div>
  </section>
{/if}

<style>
  .hero {
    padding-top: var(--space-16);
  }

  .settings {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-6);
    align-items: flex-end;
    margin: var(--space-16) 0 0;
    padding: var(--space-6) 0;
    border-top: 1px solid var(--line);
    border-bottom: 1px solid var(--line);
  }

  .board {
    margin-top: var(--space-8);
  }

  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-6);
    margin: var(--space-4) 0 0;
    padding: 0;
    list-style: none;
    font-size: 14px;
    line-height: 20px;
    color: var(--ink-muted);
  }

  .legend li {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
  }

  .swatch {
    width: 14px;
    height: 14px;
  }

  /* The Notes switch sits level with the section title, on its right. */
  .chords-head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--space-4) var(--space-8);
  }

  .chords-head > :global(:first-child) {
    flex: 1 1 480px;
    min-width: 0;
  }

  .notes-switch {
    display: inline-flex;
    align-items: center;
    gap: var(--space-3);
    min-height: 44px;
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 600;
    color: var(--ink);
    cursor: pointer;
    white-space: nowrap;
  }
</style>
