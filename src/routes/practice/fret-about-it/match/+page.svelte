<script>
  /**
   * Match Pairs: twelve face-down tiles, six major keys and their relative
   * minors. Flip two at a time; a pair stays up and plays both chords.
   * The clock starts on the first flip.
   */
  import { getContext, onDestroy, onMount } from "svelte";
  import TopBar from "$lib/practice/TopBar.svelte";
  import DiceButton from "$lib/practice/DiceButton.svelte";
  import ModePicker from "$lib/practice/fret/ModePicker.svelte";
  import { chordMidi, dealPairs, pairLine } from "$lib/practice/fret/questions.js";
  import { best, load, played, save } from "$lib/practice/fret/progress.js";

  const { player } = getContext("app");
  const PAIRS = 6;

  let progress = $state(load());
  let tiles = $state([]);
  /** Indexes of tiles face up but not yet matched (0–2). */
  let open = $state([]);
  let matched = $state(new Set());
  let flips = $state(0);
  let startedAt = $state(0);
  let now = $state(0);
  let finishedIn = $state(null);
  let lastPair = $state(null);
  let busy = false;
  let clock = 0;
  let flipBack = 0;

  const pairs = $derived(matched.size);
  const seconds = $derived(finishedIn ?? (startedAt ? Math.floor((now - startedAt) / 1000) : 0));
  const time = (s) => (s == null ? "–" : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`);

  function deal() {
    tiles = dealPairs({ pairs: PAIRS });
    open = [];
    matched = new Set();
    flips = 0;
    startedAt = 0;
    finishedIn = null;
    lastPair = null;
    busy = false;
    clearInterval(clock);
    clearTimeout(flipBack);
  }

  function flip(i) {
    if (busy || open.includes(i) || matched.has(tiles[i].pair) || finishedIn != null) return;
    if (!startedAt) {
      startedAt = performance.now();
      now = startedAt;
      clock = setInterval(() => (now = performance.now()), 250);
    }
    flips += 1;
    open = [...open, i];
    player.play(chordMidi(tiles[i].chord), 15);
    if (open.length < 2) return;

    const [a, b] = open;
    if (tiles[a].pair === tiles[b].pair) {
      matched = new Set([...matched, tiles[a].pair]);
      lastPair = tiles[a].pair;
      open = [];
      if (matched.size === PAIRS) win();
    } else {
      busy = true;
      flipBack = setTimeout(() => {
        open = [];
        busy = false;
      }, 900);
    }
  }

  function win() {
    clearInterval(clock);
    finishedIn = Math.floor((performance.now() - startedAt) / 1000);
    progress = best(played(progress), "match", finishedIn, false);
    save(progress);
  }

  onMount(() => {
    progress = load();
    deal();
  });

  onDestroy(() => {
    clearInterval(clock);
    clearTimeout(flipBack);
  });
</script>

<svelte:head>
  <title>Match Pairs · Fret About It · Fretwise</title>
</svelte:head>

<TopBar scroll>
  <DiceButton label="Deal new tiles" onroll={deal} />
  <ModePicker mode="match" />
</TopBar>

<main class="stage">
  <div class="top">
    <section class="player" aria-label="Score">
      <span class="stat"><b>{time(seconds)}</b><span>time</span></span>
      <span class="stat"><b>{flips}</b><span>flips</span></span>
      <span class="stat"><b>{pairs} of {PAIRS}</b><span>pairs</span></span>
      <span class="divider" aria-hidden="true"></span>
      <span class="stat"><b>{time(progress.best.match)}</b><span>best</span></span>
    </section>
  </div>

  <section class="card">
    <div class="tiles">
      {#each tiles as tile, i (tile.id)}
        {@const up = open.includes(i)}
        {@const done = matched.has(tile.pair)}
        <button
          type="button"
          class="tile"
          class:is-down={!up && !done}
          class:is-up={up}
          class:is-done={done}
          class:is-last={done && tile.pair === lastPair && finishedIn == null}
          aria-label={up || done ? `${tile.name} ${tile.quality}` : "Face-down tile"}
          onclick={() => flip(i)}>
          {#if up || done}
            <span class="name">{tile.name}</span>
            <span class="quality">{tile.quality}</span>
          {:else}
            <svg viewBox="0 0 100 100" width="44" height="44" aria-hidden="true">
              <path
                d="M45 94C42 94 40 92 37 88C26 73 8 52 8 30C8 12 26 4 50 4C74 4 92 12 92 30C92 35 88 37 82 37H50C45 37 42 40 42 44C42 48 45 50 49 50H67C72 50 74 53 73 57C72 60 69 62 65 62H50C45 62 42 65 42 70C42 78 45 85 48 89C50 92 48 94 45 94Z" />
            </svg>
          {/if}
        </button>
      {/each}
    </div>

    <p class="pill" aria-live="polite">
      {#if finishedIn != null}
        All six in {time(finishedIn)} and {flips} flips.
        <button type="button" class="again" onclick={deal}>Deal again</button>
      {:else if lastPair}
        {pairLine(lastPair)}
      {:else}
        Pair each major key with its relative minor.
      {/if}
    </p>
  </section>
</main>

<style>
  .stage {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
    min-height: calc(100vh - 77px);
    box-sizing: border-box;
    padding: var(--space-6) var(--space-12) var(--space-12);
    background: var(--surface-subtle);
  }

  .top {
    display: flex;
    justify-content: flex-end;
  }

  .player {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    padding: var(--space-4) var(--space-6);
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--surface);
  }

  .divider {
    width: 1px;
    align-self: stretch;
    background: var(--line);
  }

  .stat {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 58px;
  }

  .stat b {
    font-family: var(--font-display);
    font-size: 22px;
    line-height: 26px;
    font-weight: 600;
    color: var(--ink);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .stat span {
    font-size: 12px;
    line-height: 16px;
    color: var(--ink-muted);
  }

  .card {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-6);
    padding: var(--space-12);
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--surface);
  }

  .tiles {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 14px;
    width: 100%;
  }

  .tile {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    height: 168px;
    padding: 0;
    border: 1px solid var(--line-strong);
    border-radius: var(--radius-lg);
    background: var(--surface);
    cursor: pointer;
    font: inherit;
    touch-action: manipulation;
  }

  .tile.is-down {
    background: #f3efe8;
    border-color: #ece6dc;
  }

  .tile.is-down path {
    fill: #e0d8ca;
  }

  .tile.is-up,
  .tile.is-last {
    border: 2px solid var(--accent);
  }

  .tile.is-done:not(.is-last) {
    background: var(--surface-subtle);
    border-color: var(--line);
  }

  .name {
    font-family: var(--font-display);
    font-size: 40px;
    line-height: 46px;
    font-weight: 600;
    color: var(--ink);
  }

  .quality {
    font-size: 14px;
    color: var(--ink-muted);
  }

  .tile.is-done:not(.is-last) .name,
  .tile.is-done:not(.is-last) .quality {
    color: var(--line-control);
  }

  .tile:focus-visible,
  .again:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .pill {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: var(--space-3);
    min-height: 44px;
    margin: 0;
    padding: 6px 18px;
    box-sizing: border-box;
    border-radius: var(--radius-pill);
    background: var(--accent-soft);
    font-family: var(--font-display);
    font-size: 17px;
    font-weight: 600;
    color: var(--ink);
    text-align: center;
  }

  .again {
    height: 36px;
    padding: 0 14px;
    border: 0;
    border-radius: var(--radius-pill);
    background: var(--surface-inverse);
    color: var(--on-inverse);
    font: inherit;
    font-size: 15px;
    cursor: pointer;
  }

  @media (max-width: 720px) {
    .stage {
      gap: var(--space-4);
      padding: var(--space-4) var(--space-4) var(--space-8);
    }

    .player {
      width: 100%;
      justify-content: space-between;
      padding: var(--space-3) var(--space-4);
    }

    .divider {
      display: none;
    }

    .stat b {
      font-size: 18px;
      line-height: 22px;
    }

    .card {
      padding: var(--space-4);
    }

    .tiles {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 10px;
    }

    .tile {
      height: 104px;
    }

    .name {
      font-size: 30px;
      line-height: 34px;
    }

    .quality {
      font-size: 13px;
    }

    .pill {
      font-size: 15px;
      border-radius: var(--radius-lg);
    }
  }
</style>
