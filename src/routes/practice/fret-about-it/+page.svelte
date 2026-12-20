<script>
  /**
   * Fret About It: quick games for music theory (keys, chords, relative
   * minors). The start page lists the ways to play, the flashcard decks
   * with what's due, and a circle of fifths shaded by how well each key
   * is known. Progress lives in this browser (see fret/progress.js).
   */
  import { onMount } from "svelte";
  import TopBar from "$lib/practice/TopBar.svelte";
  import WeakCircle from "$lib/practice/fret/WeakCircle.svelte";
  import { DECKS, deckCards } from "$lib/practice/fret/questions.js";
  import { accuracy, dueCards, empty, known, load, overall, streak, weakest } from "$lib/practice/fret/progress.js";

  let progress = $state(empty());
  onMount(() => (progress = load()));

  const days = $derived(streak(progress));
  const decks = $derived(
    DECKS.map((deck) => {
      const cards = deckCards(deck.id, { roots: progress.roots });
      return { ...deck, count: cards.length, due: dueCards(progress, cards).length, known: Math.round(known(progress, cards) * 100) };
    }),
  );
  const due = $derived(decks.reduce((sum, d) => sum + d.due, 0));
  const weak = $derived(weakest(progress));
  const pct = $derived(overall(progress));
  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
</script>

<svelte:head>
  <title>Fret About It · Fretwise</title>
</svelte:head>

<TopBar />

<main class="stage">
  <div class="head">
    <h1>Fret About It</h1>
    {#if days > 0}
      <span class="streak">
        <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20"><path fill="var(--accent)" d="M12 2.5c.6 3.2 2.6 4.9 4.4 6.8 1.6 1.7 2.6 3.6 2.6 5.9A7 7 0 015 15.2c0-2.4 1-4.1 2.4-5.4.2 1.7 1 2.9 2.3 3.4-.5-3.9.6-7.6 2.3-10.7z" /></svg>
        {days} {days === 1 ? "day" : "days in a row"}
      </span>
    {/if}
  </div>

  <div class="cols">
    <div class="main">
      <section class="modes" aria-label="Ways to play">
        <a class="mode big" href="/practice/fret-about-it/click">
          <svg aria-hidden="true" viewBox="0 0 48 48" width="48" height="48"><circle cx="9" cy="24" r="5" fill="var(--accent)" /><circle cx="20" cy="24" r="5" fill="var(--accent)" /><circle cx="31" cy="24" r="6.5" fill="var(--accent)" stroke="var(--accent-soft)" stroke-width="4" /><circle cx="42" cy="24" r="5" fill="var(--line-strong)" /></svg>
          <span class="text">
            <span class="name">Beat the Click</span>
            <span class="blurb">Answer before beat 4. Five right in a row adds 10 BPM.</span>
          </span>
          <span class="go">
            <span class="stat"><b>{progress.best.click ?? "–"}</b><span>best BPM</span></span>
            <span class="play">Play</span>
          </span>
        </a>
        <a class="mode" href="/practice/fret-about-it/flashcards">
          <svg aria-hidden="true" viewBox="0 0 48 48" width="48" height="48"><rect x="10" y="6" width="30" height="36" rx="5" fill="var(--surface-subtle)" stroke="var(--line-strong)" stroke-width="1.5" /><rect x="5" y="10" width="30" height="34" rx="5" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.5" /><text x="20" y="32" text-anchor="middle" fill="var(--ink)" font-family="var(--font-display)" font-size="15" font-weight="700">vi</text></svg>
          <span class="name">Flashcards</span>
          <span class="blurb">Fill in scales and triads on the note pad. Cards you miss come back sooner.</span>
          <span class="meta">{due ? `${due} cards due today` : "All caught up"}</span>
        </a>
        <a class="mode" href="/practice/fret-about-it/match">
          <svg aria-hidden="true" viewBox="0 0 48 48" width="48" height="48"><rect x="4" y="4" width="18" height="18" rx="4" fill="var(--accent)" /><rect x="26" y="4" width="18" height="18" rx="4" fill="#ece6dc" /><rect x="4" y="26" width="18" height="18" rx="4" fill="#ece6dc" /><rect x="26" y="26" width="18" height="18" rx="4" fill="var(--accent)" /></svg>
          <span class="name">Match Pairs</span>
          <span class="blurb">Flip two tiles at a time to pair each major key with its relative minor.</span>
          <span class="meta">{progress.best.match != null ? `Best ${fmt(progress.best.match)}` : "No best time yet"}</span>
        </a>
      </section>

      <section class="decks" aria-labelledby="decks-h">
        <div class="decks-head">
          <h2 id="decks-h">Flashcard decks</h2>
          {#if due}<a class="btn ink" href="/practice/fret-about-it/flashcards">Study all due</a>{/if}
        </div>
        <ul>
          {#each decks as deck (deck.id)}
            <li class="deck">
              <span class="dn"><span class="dname">{deck.title}</span><span class="dsub">{deck.count} cards</span></span>
              <span class="kb"><span class="bar"><span style="width: {deck.known}%"></span></span><span class="dsub">{deck.known}% known</span></span>
              <span class="du">
                {#if deck.due}
                  <a class="due" href="/practice/fret-about-it/flashcards?deck={deck.id}">{deck.due} due</a>
                {:else}
                  <span class="dsub">All caught up</span>
                {/if}
              </span>
            </li>
          {/each}
        </ul>
      </section>
    </div>

    <section class="weak" aria-labelledby="weak-h">
      <h2 id="weak-h">Weak spots</h2>
      <WeakCircle accuracy={(id) => accuracy(progress, id)} overall={pct} />
      <div class="legend">
        <span><i style="background: var(--accent)"></i>Under 65%</span>
        <span><i style="background: var(--accent-soft)"></i>65 to 84%</span>
        <span><i class="plain"></i>85% and up</span>
      </div>
      {#if weak.length}
        <a class="btn pri" href="/practice/fret-about-it/click?keys={encodeURIComponent(weak.join(','))}">
          Drill your {weak.length === 1 ? "weakest key" : `${weak.length} weakest keys`}
        </a>
      {:else if pct == null}
        <p class="hint">Play a round of Beat the Click to shade the circle.</p>
      {/if}
    </section>
  </div>
</main>

<style>
  .stage {
    display: flex;
    flex-direction: column;
    gap: var(--space-8);
    min-height: calc(100vh - 77px);
    box-sizing: border-box;
    padding: var(--space-12) var(--space-12) var(--space-16);
    background: var(--surface-subtle);
  }

  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: var(--space-6);
  }

  h1 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 56px;
    line-height: 60px;
    font-weight: 600;
    letter-spacing: -1px;
    color: var(--ink);
  }

  h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 20px;
    line-height: 26px;
    font-weight: 600;
    color: var(--ink);
  }

  .streak {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    height: 44px;
    padding: 0 var(--space-4);
    border: 1px solid var(--line);
    border-radius: var(--radius-pill);
    background: var(--surface);
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 600;
    color: var(--ink);
  }

  .cols {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: var(--space-8);
  }

  .main {
    flex: 999 1 640px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-8);
  }

  .modes {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-4);
  }

  .mode {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding: 22px var(--space-6);
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--surface);
    color: inherit;
    text-decoration: none;
  }

  .mode:hover {
    border-color: var(--line-control);
  }

  .mode.big {
    grid-column: 1 / -1;
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-6);
    padding: var(--space-6) 28px;
    border: 2px solid var(--ink);
  }

  .mode .text {
    flex: 1 1 240px;
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  .name {
    font-family: var(--font-display);
    font-size: 20px;
    line-height: 26px;
    font-weight: 600;
    color: var(--ink);
  }

  .big .name {
    font-size: 26px;
    line-height: 32px;
  }

  .blurb {
    flex: 1 1 auto;
    font-size: 15px;
    line-height: 22px;
    color: var(--ink-body);
  }

  .meta,
  .dsub,
  .hint {
    font-size: 13px;
    line-height: 18px;
    color: var(--ink-muted);
  }

  .meta {
    font-size: 14px;
  }

  .go {
    display: flex;
    align-items: center;
    gap: var(--space-6);
  }

  .stat {
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  .stat b {
    font-family: var(--font-display);
    font-size: 22px;
    line-height: 26px;
    font-weight: 600;
    color: var(--ink);
  }

  .stat span {
    font-size: 12px;
    color: var(--ink-muted);
  }

  .play,
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 44px;
    padding: 0 18px;
    border-radius: var(--radius-pill);
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 600;
    text-decoration: none;
    white-space: nowrap;
  }

  .play {
    height: 52px;
    padding: 0 28px;
    font-size: 17px;
    background: var(--accent);
    color: var(--on-accent);
  }

  .btn.ink {
    background: var(--surface-inverse);
    color: var(--on-inverse);
  }

  .btn.pri {
    align-self: stretch;
    height: 52px;
    font-size: 16px;
    background: var(--accent);
    color: var(--on-accent);
  }

  .decks,
  .weak {
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--surface);
  }

  .decks {
    overflow: hidden;
  }

  .decks-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 44px;
    padding: 18px 20px;
  }

  .decks ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .deck {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 160px 116px;
    align-items: center;
    gap: 20px;
    padding: 14px 20px;
    border-top: 1px solid var(--line);
  }

  .dn,
  .kb {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .dname {
    font-family: var(--font-display);
    font-size: 17px;
    font-weight: 600;
    color: var(--ink);
  }

  .bar {
    height: 6px;
    border-radius: 3px;
    background: var(--line);
    overflow: hidden;
  }

  .bar span {
    display: block;
    height: 100%;
    background: var(--ink);
  }

  .du {
    display: flex;
    justify-content: flex-end;
  }

  .due {
    display: inline-flex;
    align-items: center;
    height: 32px;
    padding: 0 12px;
    border: 1px solid var(--accent);
    border-radius: var(--radius-pill);
    font-family: var(--font-display);
    font-size: 14px;
    font-weight: 600;
    color: var(--accent-ink, var(--accent));
    text-decoration: none;
  }

  .weak {
    flex: 1 1 400px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 20px;
    padding: var(--space-6);
  }

  .weak h2 {
    align-self: flex-start;
  }

  .legend {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 18px;
    font-size: 13px;
    color: var(--ink-body);
  }

  .legend span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .legend i {
    display: inline-block;
    width: 14px;
    height: 14px;
    border-radius: 4px;
  }

  .legend i.plain {
    background: var(--surface);
    border: 1px solid var(--line-strong);
    box-sizing: border-box;
  }

  .mode:focus-visible,
  .btn:focus-visible,
  .due:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  @media (max-width: 720px) {
    .stage {
      gap: var(--space-4);
      padding: var(--space-4) var(--space-4) var(--space-8);
    }

    h1 {
      font-size: 40px;
      line-height: 44px;
    }

    .cols,
    .main {
      gap: var(--space-4);
    }

    .modes {
      grid-template-columns: minmax(0, 1fr);
    }

    .mode.big {
      gap: var(--space-4);
      padding: 20px;
    }

    .go {
      width: 100%;
      justify-content: space-between;
    }

    .decks-head {
      padding: 14px 16px;
    }

    .deck {
      grid-template-columns: minmax(0, 1fr) auto;
      grid-template-areas: "n d" "b b";
      gap: 10px 12px;
      padding: 12px 16px;
    }

    .dn {
      grid-area: n;
    }

    .kb {
      grid-area: b;
    }

    .du {
      grid-area: d;
    }

    .weak {
      padding: var(--space-4);
    }
  }
</style>
