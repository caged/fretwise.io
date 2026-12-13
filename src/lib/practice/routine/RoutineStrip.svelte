<script>
  /**
   * The routine's three blocks in a row with the time left in each, the
   * block clock and a skip to the next block. Pick a block to go back to it.
   */
  import Icon from "../Icon.svelte";
  import { clock } from "../session.js";

  /**
   * @type {{
   *   blocks: { id: string, title: string, seconds: number, elapsed: number }[],
   *   current: number, running: boolean, streak: number,
   *   ontoggle: () => void, onnext: () => void, onpick: (index: number) => void,
   * }}
   */
  let { blocks, current, running, streak = 0, ontoggle, onnext, onpick } = $props();

  const active = $derived(blocks[current] ?? null);
  const left = (b) => Math.max(0, b.seconds - b.elapsed);
  const done = (b) => b.elapsed >= b.seconds;
  const total = $derived(blocks.reduce((sum, b) => sum + b.seconds, 0));
</script>

<section class="strip" aria-label="Today's routine">
  <ol class="blocks">
    {#each blocks as block, i (block.id)}
      <li style="flex-grow: {block.seconds / total}">
        <button
          type="button"
          class="block"
          class:is-current={i === current}
          class:is-done={done(block)}
          aria-current={i === current ? "step" : undefined}
          onclick={() => onpick(i)}>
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

  <div class="clock">
    {#if active}
      <span class="left" aria-live="off"><b>{clock(left(active))}</b><span>left in {active.title.toLowerCase()}</span></span>
      <button type="button" class="round" class:on={running} aria-label={running ? "Pause the clock" : "Start the clock"} title={running ? "Pause the clock" : "Start the clock"} onclick={ontoggle}>
        <Icon name={running ? "pause" : "timer"} size={18} />
      </button>
      <button type="button" class="pill" onclick={onnext}>{current < blocks.length - 1 ? "Next block" : "Finish"}</button>
    {:else}
      <span class="left"><b>Done</b><span>{streak} {streak === 1 ? "day" : "days"} in a row</span></span>
    {/if}
  </div>
</section>

<style>
  .strip {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-4) var(--space-8);
    padding: var(--space-3) var(--space-6);
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--surface);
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
    color: var(--ink-muted);
    text-align: left;
    cursor: pointer;
  }

  .block:hover {
    background: var(--surface-subtle);
  }

  .block.is-current {
    border-color: var(--line);
    background: var(--surface-subtle);
    color: var(--ink);
  }

  .block:focus-visible {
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
    color: var(--ink);
  }

  .time {
    font-size: 13px;
    font-variant-numeric: tabular-nums;
  }

  .bar {
    grid-column: 1 / -1;
    height: 4px;
    border-radius: 2px;
    background: var(--line);
    overflow: hidden;
  }

  .bar span {
    display: block;
    height: 100%;
    border-radius: 2px;
    background: var(--ink-muted);
  }

  .is-current .bar span {
    background: var(--accent);
  }

  .is-done .bar span {
    background: var(--ink);
  }

  .clock {
    display: flex;
    align-items: center;
    gap: var(--space-3);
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
    font-size: 28px;
    line-height: 32px;
    font-weight: 600;
    color: var(--ink);
    font-variant-numeric: tabular-nums;
  }

  .left span {
    font-size: 12px;
    color: var(--ink-muted);
    white-space: nowrap;
  }

  .round {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    box-sizing: border-box;
    padding: 0;
    border-radius: 50%;
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--ink);
    cursor: pointer;
    flex: none;
  }

  .round:hover,
  .pill:hover {
    border-color: var(--line-control);
  }

  .round.on {
    background: var(--surface-inverse);
    border-color: var(--surface-inverse);
    color: var(--on-inverse);
  }

  .pill {
    height: 44px;
    padding: 0 var(--space-4);
    border-radius: var(--radius-pill);
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--ink);
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 600;
    cursor: pointer;
  }

  .round:focus-visible,
  .pill:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  /* On a phone each block stacks its time under its name. */
  @media (max-width: 560px) {
    .strip {
      padding: var(--space-3);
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
