<script>
  import { intervalRole, prettyName } from "../theory.js";

  /**
   * "Notes and intervals": one large dot per note with its interval under it.
   * `notes` and `intervals` are parallel arrays in Tonal spelling.
   */
  let { notes = [], intervals = [], title = "Notes and intervals" } = $props();
</script>

<div class="note-dots">
  <p class="fw-eyebrow">{title}</p>
  <ul>
    {#each notes as note, i (i)}
      <li>
        <span class="fw-dot is-lg is-{intervalRole(intervals[i])}">{prettyName(note)}</span>
        <span class="fw-caption">{intervals[i] ?? ""}</span>
      </li>
    {/each}
  </ul>
</div>

<style>
  .note-dots {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }

  ul {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-4);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-2);
  }
</style>
