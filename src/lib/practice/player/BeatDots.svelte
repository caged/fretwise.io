<script>
  /**
   * The metronome dots: one per beat, the current one lit and the ones
   * already played this bar darker. During the count-in they are dotted
   * outlines, so it reads apart from the bars that follow.
   */
  let { beat = -1, countIn = false, beats = 4 } = $props();
</script>

<div class="beats" class:is-count={countIn} aria-hidden="true">
  {#each Array(beats) as _, i (i)}
    <span class="beat" class:is-on={i === beat} class:is-past={beat >= 0 && i < beat}></span>
  {/each}
</div>

<style>
  .beats {
    display: flex;
    gap: var(--space-2);
  }

  .beat {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--line-strong);
  }

  .beat.is-on {
    background: var(--accent);
    box-shadow: 0 0 0 4px var(--accent-soft);
  }

  .beat.is-past {
    background: var(--ink-muted);
  }

  .is-count .beat {
    box-sizing: border-box;
    border: 1.5px dotted var(--ink-muted);
    background: none;
    box-shadow: none;
  }

  .is-count .beat.is-on,
  .is-count .beat.is-past {
    border-color: var(--accent);
    background: none;
  }

  .is-count .beat.is-on {
    border-style: dotted;
    transform: scale(1.2);
  }
</style>
