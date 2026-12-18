<script>
  /** −10, the tempo and +10. `hint` is a short note under "BPM", such as "next bar". */
  let { bpm = $bindable(), step = 10, min = 20, max = 240, hint = "" } = $props();

  const nudge = (delta) => (bpm = Math.max(min, Math.min(max, Math.round(bpm + delta))));
</script>

<div class="tempo" role="group" aria-label="Tempo">
  <button type="button" class="step" aria-label="{step} BPM slower" disabled={bpm <= min} onclick={() => nudge(-step)}>−{step}</button>
  <span class="bpm" aria-live="polite"><b>{bpm}</b><span>BPM{#if hint} · {hint}{/if}</span></span>
  <button type="button" class="step" aria-label="{step} BPM faster" disabled={bpm >= max} onclick={() => nudge(step)}>+{step}</button>
</div>

<style>
  .tempo {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .step {
    height: 44px;
    min-width: 52px;
    box-sizing: border-box;
    padding: 0 var(--space-3);
    border-radius: var(--radius-pill);
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--ink);
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 600;
    cursor: pointer;
  }

  .step:hover:not(:disabled) {
    border-color: var(--line-control);
  }

  .step:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .step:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .bpm {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 58px;
  }

  .bpm b {
    font-family: var(--font-display);
    font-size: 22px;
    line-height: 24px;
    font-weight: 600;
    color: var(--ink);
    font-variant-numeric: tabular-nums;
  }

  .bpm span {
    font-size: 11px;
    line-height: 14px;
    letter-spacing: 0.5px;
    color: var(--ink-muted);
    white-space: nowrap;
  }
</style>
