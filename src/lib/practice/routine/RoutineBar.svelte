<script>
  /**
   * The routine bar over the practice pages while a routine runs: the three
   * blocks with the time left in each, the clock, and a step to the next
   * block. Each block is a real practice page, opened with that block's
   * settings; when a block's time is up a chime plays and the next page
   * loads. It folds down to one line.
   */
  import { getContext, onMount, tick } from "svelte";
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import Icon from "../Icon.svelte";
  import { clock } from "../session.js";
  import { BLOCKS, blockSeconds, blockForPath } from "./plan.js";
  import { routine, loadRoutine, saveRoutine, running, urlFor, endRoutine } from "./run.svelte.js";

  const { player } = getContext("app");

  onMount(loadRoutine);

  const run = $derived(routine.log.run);
  const entry = $derived(running());
  const seconds = $derived(blockSeconds(routine.log.settings.length));
  const current = $derived(entry?.block ?? 0);
  const blocks = $derived(
    BLOCKS.map((b, i) => ({ ...b, seconds: seconds[i], elapsed: entry?.elapsed[i] ?? 0 })),
  );
  const active = $derived(blocks[current] ?? null);
  /** This page is the block that's running (not another practice page). */
  const here = $derived(blockForPath(page.url.pathname) === current);

  const left = (b) => Math.max(0, b.seconds - b.elapsed);
  const done = (b) => b.elapsed >= b.seconds;

  // ---- the clock ----

  onMount(() => {
    let last = performance.now();
    let saved = 0;
    const id = setInterval(() => {
      const now = performance.now();
      const delta = (now - last) / 1000;
      last = now;
      const e = running();
      if (!e || !routine.log.run.running || e.block >= BLOCKS.length) return;
      const i = e.block;
      e.elapsed[i] = Math.min(seconds[i], e.elapsed[i] + delta);
      if (e.elapsed[i] >= seconds[i]) timeUp();
      else if (now - saved > 2000) {
        saved = now;
        saveRoutine();
      }
    }, 250);
    return () => clearInterval(id);
  });

  /** A soft three-note chime, so the end of a block is heard. */
  function chime() {
    try {
      player.play([76, 83, 88], 0.14, { ring: true });
    } catch {
      // no audio yet
    }
  }

  async function open(index) {
    const e = running();
    if (!e) return;
    if (index >= BLOCKS.length) {
      e.block = BLOCKS.length;
      endRoutine();
      await goto("/practice/routine");
      return;
    }
    e.block = index;
    saveRoutine();
    await goto(urlFor(index));
  }

  async function timeUp() {
    // The next page stops the last one's music as it loads; the chime comes after, or that stop damps it too.
    await open(running().block + 1);
    await tick();
    chime();
  }

  function toggleClock() {
    run.running = !run.running;
    saveRoutine();
  }

  function toggleFold() {
    run.collapsed = !run.collapsed;
    saveRoutine();
  }

</script>

{#if run && entry && active}
  <section class="routine" class:collapsed={run.collapsed} aria-label="Today's routine">
    {#if run.collapsed}
      <div class="line">
        <span class="label">Today's routine</span>
        <span class="now">{active.title} <b>{clock(left(active))}</b></span>
      </div>
    {:else}
      <ol class="blocks">
        {#each blocks as block, i (block.id)}
          <li style="flex-grow: {block.seconds}">
            <button
              type="button"
              class="block"
              class:is-current={i === current}
              class:is-done={done(block)}
              aria-current={i === current ? "step" : undefined}
              onclick={() => open(i)}>
              <span class="name">
                {#if done(block)}<Icon name="check" size={16} />{/if}
                {block.title}
              </span>
              <span class="time">{done(block) ? `${Math.round(block.seconds / 60)} min` : clock(left(block))}</span>
              <span class="bar" aria-hidden="true"><span style="width: {Math.min(100, (block.elapsed / block.seconds) * 100)}%"></span></span>
            </button>
          </li>
        {/each}
      </ol>
    {/if}

    <div class="controls">
      {#if !run.collapsed}
        <span class="left"><b>{clock(left(active))}</b><span>left in {active.title.toLowerCase()}</span></span>
      {/if}
      {#if !here}
        <button type="button" class="pill" onclick={() => open(current)}>Back to {active.title.toLowerCase()}</button>
      {/if}
      <button
        type="button"
        class="round"
        class:on={run.running}
        aria-label={run.running ? "Pause the clock" : "Start the clock"}
        title={run.running ? "Pause the clock" : "Start the clock"}
        onclick={toggleClock}>
        <Icon name={run.running ? "pause" : "timer"} size={18} />
      </button>
      <button type="button" class="pill" onclick={() => open(current + 1)}>{current < BLOCKS.length - 1 ? "Next" : "Finish"}</button>
      <button
        type="button"
        class="icon"
        aria-expanded={!run.collapsed}
        aria-label={run.collapsed ? "Show the routine" : "Fold the routine away"}
        title={run.collapsed ? "Show the routine" : "Fold the routine away"}
        onclick={toggleFold}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d={run.collapsed ? "M6 9l6 6 6-6" : "M6 15l6-6 6 6"} /></svg>
      </button>
      <button type="button" class="icon" aria-label="End the routine" title="End the routine" onclick={endRoutine}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </div>
  </section>
{/if}

<style>
  .routine {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3) var(--space-8);
    padding: var(--space-3) var(--space-6);
    border-bottom: 1px solid var(--line);
    background: var(--surface-inverse);
    color: var(--on-inverse);
    /* The bar is dark, so its own controls use the inverse palette. */
    --bar-line: color-mix(in srgb, var(--on-inverse) 22%, transparent);
    --bar-muted: color-mix(in srgb, var(--on-inverse) 62%, transparent);
  }

  .routine.collapsed {
    padding-top: var(--space-2);
    padding-bottom: var(--space-2);
  }

  .line {
    display: flex;
    align-items: baseline;
    gap: var(--space-4);
    flex: 1 1 auto;
  }

  .label {
    font-family: var(--font-display);
    font-size: 14px;
    font-weight: 600;
    color: var(--bar-muted);
  }

  .now {
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 600;
  }

  .now b {
    margin-left: var(--space-1);
    font-variant-numeric: tabular-nums;
  }

  .blocks {
    display: flex;
    flex: 1 1 420px;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .blocks li {
    flex-basis: 0;
    min-width: 0;
  }

  .block {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: baseline;
    gap: var(--space-1) var(--space-2);
    width: 100%;
    box-sizing: border-box;
    padding: var(--space-2) var(--space-3);
    border: 1px solid transparent;
    border-radius: var(--radius-md);
    background: none;
    font: inherit;
    color: var(--bar-muted);
    text-align: left;
    cursor: pointer;
  }

  .block:hover {
    border-color: var(--bar-line);
  }

  .block.is-current {
    border-color: var(--bar-line);
    color: var(--on-inverse);
  }

  .block:focus-visible,
  .round:focus-visible,
  .pill:focus-visible,
  .icon:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .name {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .is-done .name {
    color: var(--on-inverse);
  }

  .time {
    font-size: 13px;
    font-variant-numeric: tabular-nums;
  }

  .bar {
    grid-column: 1 / -1;
    height: 4px;
    border-radius: 2px;
    background: var(--bar-line);
    overflow: hidden;
  }

  .bar span {
    display: block;
    height: 100%;
    border-radius: 2px;
    background: var(--bar-muted);
  }

  .is-current .bar span {
    background: var(--accent);
  }

  .is-done .bar span {
    background: var(--on-inverse);
  }

  .controls {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin-left: auto;
  }

  .left {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    margin-right: var(--space-2);
  }

  .left b {
    font-family: var(--font-display);
    font-size: 26px;
    line-height: 28px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .left span {
    font-size: 12px;
    color: var(--bar-muted);
    white-space: nowrap;
  }

  .round,
  .icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    box-sizing: border-box;
    padding: 0;
    border-radius: 50%;
    border: 1px solid var(--bar-line);
    background: none;
    color: var(--on-inverse);
    cursor: pointer;
    flex: none;
  }

  .icon {
    border-color: transparent;
    color: var(--bar-muted);
  }

  .icon svg {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.75;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .round:hover,
  .pill:hover {
    border-color: var(--bar-muted);
  }

  .icon:hover {
    color: var(--on-inverse);
  }

  .round.on {
    background: var(--on-inverse);
    border-color: var(--on-inverse);
    color: var(--surface-inverse);
  }

  .pill {
    height: 40px;
    padding: 0 var(--space-4);
    border-radius: var(--radius-pill);
    border: 1px solid var(--bar-line);
    background: none;
    color: var(--on-inverse);
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
  }

  .collapsed .round,
  .collapsed .icon {
    width: 32px;
    height: 32px;
  }

  .collapsed .pill {
    height: 32px;
  }

  /* On a phone each block stacks its time under its name. */
  @media (max-width: 560px) {
    .routine {
      padding-left: var(--space-3);
      padding-right: var(--space-3);
    }

    .blocks li {
      flex-grow: 1 !important;
    }

    .block {
      grid-template-columns: 1fr;
      padding: var(--space-2);
    }
  }
</style>
