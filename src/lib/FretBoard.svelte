<script>
  import { intervalRole } from "./theory.js";

  /**
   * The neck as a grid: one row per string (high string on top), an open
   * string column, then one column per fret. Scale notes are coloured dots;
   * other notes are muted labels. When a position is picked, scale notes
   * outside it (`inPosition === false`) drop back to labels too.
   */
  let { fretData, label = "Fretboard" } = $props();

  const INLAYS = { 3: 1, 5: 1, 7: 1, 9: 1, 12: 2, 15: 1, 17: 1, 19: 1, 21: 1, 24: 2 };

  const fretNumbers = $derived(Array.from({ length: fretData.count - 1 }, (_, i) => i + 1));

  function dotClass(note) {
    if (!note.interval) return "is-off";
    if (note.inPosition === false) return "is-off is-out";
    return `is-${intervalRole(note.interval)}`;
  }
</script>

<div class="board-well">
  <div
    class="board"
    role="img"
    aria-label={label}
    style="--frets: {fretNumbers.length}">
    <div class="row head" aria-hidden="true">
      <div></div>
      {#each fretNumbers as fret (fret)}<div>{fret}</div>{/each}
    </div>
    {#each fretData.strings as notes, s (s)}
      <div class="row" aria-hidden="true">
        {#each notes as note (note.fret)}
          <div class="cell" class:open={note.fret === 0} class:first={note.fret === 1}>
            <span class="fw-dot {dotClass(note)}">{note.label}</span>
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
