<script module>
  /** The key a fretboard note goes by in `data-cell` and in note-on sources. */
  export const cellKey = (note) => `${note.string}-${note.fret}`;
</script>

<script>
  import { getContext } from "svelte";
  import { onNoteOn } from "./noteEvents.js";
  import { pulseDot } from "./pulse.js";
  import { intervalRole } from "./theory.js";

  /**
   * The neck as a grid: one row per string (high string on top), an open
   * string column, then one column per fret. Scale notes are coloured dots;
   * other notes are muted labels. When a position is picked, scale notes
   * outside it (`inPosition === false`) drop back to labels too.
   *
   * Click any note to hear it. Whatever sounds anywhere on the page lights up
   * here. A play whose source lists `cells` (cellKey per note, in play order)
   * pulses exactly those spots, as a click on the board or playing a position
   * does; anything else (the scale, a chord) pulses every place that exact
   * pitch sits, or only the ones inside the chosen position when there are some.
   * `active` (a cellKey, or a list of them) holds a ring on the note a
   * looping player is sounding now.
   *
   * For the keyboard the board is one tab stop (a roving tabindex): arrow
   * keys move along a string or across strings, Home and End jump to the
   * open string and the last fret, Enter or Space plays.
   */
  let { fretData, label = "Fretboard", active = null } = $props();
  const activeCells = $derived(new Set([active ?? []].flat()));

  const INLAYS = { 3: 1, 5: 1, 7: 1, 9: 1, 12: 2, 15: 1, 17: 1, 19: 1, 21: 1, 24: 2 };

  const fretNumbers = $derived(Array.from({ length: fretData.count - 1 }, (_, i) => i + 1));

  const { player } = getContext("app");
  let boardEl = $state();

  function play(note) {
    if (note.note.midi == null) return;
    player.play([note.note.midi], 0, { source: { cells: [cellKey(note)] } });
  }

  $effect(() =>
    onNoteOn(({ midi, index, source }) => {
      if (!boardEl) return;
      let hits;
      if (source?.cells) {
        hits = [...boardEl.querySelectorAll(`[data-cell="${source.cells[index]}"]`)];
      } else {
        hits = [...boardEl.querySelectorAll(`[data-midi="${midi}"]`)];
        const inside = hits.filter((el) => !el.classList.contains("is-out"));
        if (inside.length) hits = inside;
      }
      for (const el of hits) pulseDot(el, { fill: el.classList.contains("is-off") });
    }),
  );

  // The roving tab stop: the last note focused, else the first scale note.
  let focused = $state(null);
  const firstKey = $derived.by(() => {
    for (const notes of fretData.strings) {
      const hit = notes.find((note) => note.interval && note.inPosition !== false);
      if (hit) return cellKey(hit);
    }
    return "0-0";
  });
  // A retune can drop a string (7 to 6), so only keep the remembered stop
  // while that cell still exists.
  const hasCell = (key) => {
    const [string, fret] = key.split("-").map(Number);
    return string < fretData.strings.length && fret < fretData.count;
  };
  const stopKey = $derived(focused && hasCell(focused) ? focused : firstKey);

  const MOVES = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] };

  function onKeydown(event, note) {
    const strings = fretData.strings.length;
    const last = fretData.count - 1;
    let string = note.string;
    let fret = note.fret;
    if (MOVES[event.key]) {
      string = Math.min(strings - 1, Math.max(0, string + MOVES[event.key][0]));
      fret = Math.min(last, Math.max(0, fret + MOVES[event.key][1]));
    } else if (event.key === "Home") fret = 0;
    else if (event.key === "End") fret = last;
    else return;
    event.preventDefault();
    focused = `${string}-${fret}`;
    boardEl?.querySelector(`[data-cell="${focused}"]`)?.focus();
  }

  function noteLabel(note) {
    const where = `string ${note.string + 1}, ${note.fret === 0 ? "open" : `fret ${note.fret}`}`;
    const role = !note.interval ? "not in the scale" : note.inPosition === false ? "outside this position" : note.interval === "1P" ? "root" : `interval ${note.interval}`;
    return `${note.note.name}, ${where}, ${role}`;
  }

  function dotClass(note) {
    if (!note.interval) return "is-off";
    if (note.inPosition === false) return "is-off is-out";
    return `is-${intervalRole(note.interval)}`;
  }
</script>

<div class="board-well">
  <div
    bind:this={boardEl}
    class="board"
    role="group"
    aria-label={label}
    style="--frets: {fretNumbers.length}">
    <div class="row head" aria-hidden="true">
      <div></div>
      {#each fretNumbers as fret (fret)}<div>{fret}</div>{/each}
    </div>
    {#each fretData.strings as notes, s (s)}
      <div class="row">
        {#each notes as note (note.fret)}
          <div class="cell" class:open={note.fret === 0} class:first={note.fret === 1}>
            <button
              type="button"
              tabindex={cellKey(note) === stopKey ? 0 : -1}
              class="fw-dot note {dotClass(note)}"
              class:is-playing={activeCells.has(cellKey(note))}
              data-midi={note.note.midi}
              data-cell={cellKey(note)}
              aria-label={noteLabel(note)}
              title="Play {note.note.name}"
              onfocus={() => (focused = cellKey(note))}
              onkeydown={(event) => onKeydown(event, note)}
              onclick={() => play(note)}>{note.label}</button>
          </div>
        {/each}
      </div>
    {/each}
    <div class="row inlays" aria-hidden="true">
      <div></div>
      {#each fretNumbers as fret (fret)}
        <div>
          {#each Array(INLAYS[fret] ?? 0) as _, i (i)}<span></span>{/each}
        </div>
      {/each}
    </div>
  </div>
</div>

<style>
  .board-well {
    background: var(--surface-subtle);
    border-radius: var(--radius-sm);
    padding: var(--space-6);
    overflow-x: auto;
  }

  .board {
    min-width: 880px;
  }

  .row {
    display: grid;
    grid-template-columns: 44px repeat(var(--frets), minmax(0, 1fr));
  }

  .head > div {
    text-align: center;
    font-family: var(--font-body);
    font-size: 14px;
    line-height: 20px;
    color: var(--ink-muted);
    padding-bottom: var(--space-2);
  }

  .cell {
    height: 40px;
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    border-right: 1px solid var(--line-strong);
  }

  /* the string */
  .cell::before {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    top: 50%;
    height: 1px;
    background: var(--line-control);
  }

  .cell.open {
    border-right: 0;
  }

  .cell.open::before {
    display: none;
  }

  /* the nut */
  .cell.first {
    border-left: 4px solid var(--ink);
  }

  .note {
    margin: 0;
    padding: 0;
    border: 0;
    cursor: pointer;
    z-index: 1;
  }

  .note.is-playing {
    box-shadow:
      0 0 0 2px var(--surface),
      0 0 0 4px var(--ink);
    transform: scale(1.15);
    transition: transform 0.12s ease;
  }

  .note:hover {
    filter: brightness(1.12);
  }

  .note:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .cell .note.is-off:hover {
    color: var(--ink);
  }

  /* off-scale labels sit on the string; give them a ground so it doesn't
     strike through the letter */
  .cell :global(.fw-dot.is-off) {
    padding: 0 2px;
    background: var(--surface-subtle);
  }

  .cell :global(.fw-dot.is-out) {
    color: var(--ink-body);
    font-weight: 600;
  }

  .inlays > div {
    display: flex;
    justify-content: center;
    gap: 6px;
    padding-top: var(--space-3);
    height: 6px;
  }

  .inlays span {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--line-control);
  }
</style>
