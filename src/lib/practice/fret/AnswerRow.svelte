<script>
  /**
   * The answer screen's row: a key's seven chords (or notes), each with its
   * numeral or degree on top, and the ones that answer the question lit.
   */
  let { cells = [], label = "" } = $props();
</script>

<ol class="row" aria-label={label}>
  {#each cells as cell, i (i)}
    <li class="cell" class:is-lit={cell.lit}>
      <span class="top">{cell.top}</span>
      <span class="name">{cell.label}</span>
    </li>
  {/each}
</ol>

<style>
  .row {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    gap: var(--space-2);
    width: 100%;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .cell {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    min-width: 0;
    padding: var(--space-3) 2px;
    border: 1px solid var(--line);
    border-radius: var(--radius-md);
    background: var(--surface);
  }

  .top {
    font-family: var(--font-display);
    font-size: 14px;
    line-height: 18px;
    font-weight: 600;
    color: var(--ink-muted);
  }

  .name {
    font-family: var(--font-display);
    font-size: 24px;
    line-height: 30px;
    font-weight: 600;
    color: var(--ink);
    white-space: nowrap;
  }

  .cell.is-lit {
    background: var(--accent);
    border-color: var(--accent);
  }

  .cell.is-lit .top,
  .cell.is-lit .name {
    color: var(--on-accent);
  }

  @media (max-width: 720px) {
    .row {
      gap: 5px;
    }

    .cell {
      padding: var(--space-2) 0;
    }

    .top {
      font-size: 11px;
      line-height: 14px;
    }

    .name {
      font-size: 15px;
      line-height: 20px;
    }
  }
</style>
