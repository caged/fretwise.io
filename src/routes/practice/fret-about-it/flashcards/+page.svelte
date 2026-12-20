<script>
  /**
   * Flashcards: fill in a scale or a triad, note by note, on a
   * 12-note pad. A note spelled the other way (G♭ for F♯) counts, and the
   * card shows the key's own spelling. Cards answered without a slip wait
   * 1, 3, then 7 days; a missed card comes back within 3 cards.
   */
  import { getContext, onMount } from "svelte";
  import { Note } from "tonal";
  import TopBar from "$lib/practice/TopBar.svelte";
  import DiceButton from "$lib/practice/DiceButton.svelte";
  import Picker from "$lib/practice/jam/Picker.svelte";
  import ModePicker from "$lib/practice/fret/ModePicker.svelte";
  import { isTyping } from "$lib/practice/keys.js";
  import { prettyName } from "$lib/theory.js";
  import { DECKS, PAD, ROOTS, checkNote, deckCards, keyById } from "$lib/practice/fret/questions.js";
  import { dueCards, load, record, requeue, save, schedule, played } from "$lib/practice/fret/progress.js";

  const { player } = getContext("app");

  let deckId = $state("all");
  let progress = $state(load());
  let queue = $state([]);
  let total = $state(0);
  let rights = $state(0);
  let misses = $state(0);

  /** Notes spelled so far on this card, as the card spells them. */
  let filled = $state([]);
  /** Whether this card had a slip (a wrong tap or a peek). */
  let slipped = $state(false);
  let revealed = $state(false);
  /** The last tap: { note, right, respelled } for a moment's feedback. */
  let flash = $state(null);

  const card = $derived(queue[0] ?? null);
  const done = $derived(card && (filled.length === card.notes.length || revealed));
  const deckTitle = $derived(deckId === "all" ? "All due" : DECKS.find((d) => d.id === deckId).title);

  /** "all" or "natural": whether triads on sharp and flat roots come up. Kept with progress. */
  const roots = $derived(progress.roots ?? "all");
  const hasTriads = $derived(deckId === "all" || deckId === "chords");
  const rootGroups = $derived([
    {
      options: ROOTS,
      selected: roots,
      onselect: (id) => {
        progress = { ...progress, roots: id };
        save(progress);
        deal();
      },
    },
  ]);

  const deckGroups = $derived([
    {
      options: [{ id: "all", title: "All due" }, ...DECKS.map((d) => ({ id: d.id, title: d.title, sub: d.blurb }))],
      selected: deckId,
      onselect: (id) => {
        deckId = id;
        deal();
      },
    },
  ]);

  function cardsFor(id) {
    const options = { roots };
    return id === "all" ? DECKS.flatMap((d) => deckCards(d.id, options)) : deckCards(id, options);
  }

  function shuffle(list) {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  /** A fresh session: due cards (or, with `all`, any cards), at most 20, shuffled. */
  function deal({ all = false } = {}) {
    const cards = cardsFor(deckId);
    queue = shuffle(all ? cards : dueCards(progress, cards)).slice(0, 20);
    total = queue.length;
    rights = 0;
    misses = 0;
    resetCard();
  }

  function resetCard() {
    filled = [];
    slipped = false;
    revealed = false;
    flash = null;
  }

  function sound(notes) {
    let last = 0;
    const midi = notes.map((n) => {
      let m = Note.midi(`${n}3`);
      while (m <= last) m += 12;
      last = m;
      return m;
    });
    player.play(midi, notes.length > 3 ? 160 : 15, { ring: notes.length > 3 });
  }

  function tap(note) {
    if (!card || done) return;
    const expected = card.notes[filled.length];
    const result = checkNote(note, expected);
    flash = { note, ...result };
    if (result.right) {
      filled = [...filled, expected];
      player.play([Note.midi(`${expected}4`)], 0);
      if (filled.length === card.notes.length) finish();
    } else {
      slipped = true;
    }
  }

  function reveal() {
    if (!card || done) return;
    slipped = true;
    revealed = true;
    finish();
  }

  function finish() {
    const ok = !slipped;
    if (ok) rights += 1;
    else misses += 1;
    progress = schedule(progress, card.id, ok);
    progress = card.keyId ? record(progress, card.keyId, ok) : played(progress);
    save(progress);
    sound(card.notes);
  }

  function next() {
    if (!done) return;
    queue = requeue(queue, !slipped);
    resetCard();
  }

  function onkey(event) {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return;
    if (event.key === " " || event.code === "Space") {
      event.preventDefault();
      if (event.repeat) return;
      if (done) next();
      else reveal();
    } else if (event.key === "Enter" && done) {
      event.preventDefault();
      next();
    }
  }

  const reroll = () => {
    deckId = DECKS[Math.floor(Math.random() * DECKS.length)].id;
    deal();
  };

  onMount(() => {
    progress = load();
    const deck = new URLSearchParams(window.location.search).get("deck");
    if (DECKS.some((d) => d.id === deck)) deckId = deck;
    const rootsParam = new URLSearchParams(window.location.search).get("roots");
    if (ROOTS.some((r) => r.id === rootsParam)) progress = { ...progress, roots: rootsParam };
    deal();
  });

  const usedPitch = (note) => filled.some((n) => Note.chroma(n) === Note.chroma(note));
</script>

<svelte:head>
  <title>Flashcards · Fret About It · Fretwise</title>
</svelte:head>

<svelte:window onkeydown={onkey} />

<TopBar scroll>
  <DiceButton label="Shuffle a random deck" onroll={reroll} />
  <ModePicker mode="flashcards" />
  <Picker label="Deck" value={deckTitle} groups={deckGroups} />
  {#if hasTriads}
    <Picker label="Triad roots" value={roots === "natural" ? "Natural only" : "All"} groups={rootGroups} />
  {/if}
</TopBar>

<main class="stage">
  <section class="boxes" aria-label="This session">
    <div class="box"><b>{Math.min(total, rights + misses + (card ? 1 : 0))} of {total}</b><span>due today</span></div>
    <div class="box"><b>{rights}</b><span>right, back in a day or more</span></div>
    <div class="box"><b>{misses}</b><span>missed, back within 3 cards</span></div>
    <div class="box"><b>{queue.length}</b><span>still to go</span></div>
  </section>

  <section class="card" aria-live="polite">
    {#if !card}
      <h1 class="q">{total ? "Deck done" : "Nothing due"}</h1>
      <p class="line">{total ? `${rights} right first time, ${misses} to see again.` : "Every card in this deck is waiting for another day."}</p>
      <button type="button" class="btn ink" onclick={() => deal({ all: true })}>Study them anyway</button>
    {:else}
      <h1 class="q">{card.prompt}</h1>
      <ol class="slots" style="--n: {card.notes.length}" aria-label="{filled.length} of {card.notes.length} notes">
        {#each card.notes as note, i (i)}
          <li class="slot" class:is-filled={i < filled.length || revealed} class:is-now={!done && i === filled.length}>
            {#if i < filled.length || revealed}{prettyName(note)}{:else if card.degrees}<span class="degree" aria-label="degree {card.degrees[i]}">{card.degrees[i]}</span>{/if}
          </li>
        {/each}
      </ol>

      <p class="feedback">
        {#if flash && !flash.right && !done}
          Not {prettyName(flash.note)}.
        {:else if flash?.respelled}
          Right. This {card.keyId ? "key" : "triad"} spells it {prettyName(flash.spelled)}.
        {:else if done && revealed}
          Here it is. This card comes back within 3 cards.
        {:else if done && slipped}
          Got there. This card comes back within 3 cards.
        {:else if done}
          Clean. See you {progress.cards[card.id]?.box > 1 ? "in a few days" : "tomorrow"}.
        {/if}
      </p>

      <div class="pad" role="group" aria-label="Note pad">
        {#each PAD as key (key.note)}
          <button
            type="button"
            class="note"
            class:is-acc={key.alt}
            class:is-used={usedPitch(key.note)}
            class:is-miss={flash && !flash.right && !done && Note.chroma(flash.note) === Note.chroma(key.note)}
            disabled={done}
            aria-label={key.alt ? `${prettyName(key.note)} or ${prettyName(key.alt)}` : key.note}
            onclick={(e) => tap(key.alt && e.target.closest("[data-alt]") ? key.alt : key.note)}>
            {#if key.alt}
              <span>{prettyName(key.note)}</span><small data-alt>{prettyName(key.alt)}</small>
            {:else}
              {key.note}
            {/if}
          </button>
        {/each}
      </div>

      <div class="actions">
        {#if done}
          <button type="button" class="btn ink" onclick={next}>Next card <kbd>Space</kbd></button>
        {:else}
          <button type="button" class="btn" onclick={reveal}>Show answer <kbd>Space</kbd></button>
        {/if}
      </div>
    {/if}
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

  .boxes {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
  }

  .box {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
    padding: 14px 16px;
    border: 1px solid var(--line);
    border-radius: var(--radius-md);
    background: var(--surface);
  }

  .box b {
    font-family: var(--font-display);
    font-size: 24px;
    line-height: 28px;
    font-weight: 600;
    color: var(--ink);
  }

  .box span {
    font-size: 13px;
    line-height: 18px;
    color: var(--ink-muted);
  }

  .card {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-6);
    padding: var(--space-12) var(--space-12) var(--space-8);
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--surface);
  }

  .q {
    margin: 0;
    font-family: var(--font-display);
    font-size: 44px;
    line-height: 52px;
    font-weight: 600;
    letter-spacing: -0.5px;
    color: var(--ink);
    text-align: center;
  }

  .slots {
    display: grid;
    grid-template-columns: repeat(var(--n, 7), minmax(0, 72px));
    justify-content: center;
    gap: 10px;
    width: 100%;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .slot {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 72px;
    box-sizing: border-box;
    border: 1px solid var(--line-strong);
    border-radius: var(--radius-md);
    background: var(--surface);
    font-family: var(--font-display);
    font-size: 26px;
    font-weight: 600;
    color: var(--ink);
  }

  .degree {
    color: var(--line-strong);
    font-size: 0.8em;
    font-weight: 500;
    white-space: nowrap;
  }


  .slot.is-filled {
    background: var(--surface-inverse);
    border-color: var(--surface-inverse);
    color: var(--on-inverse);
  }

  .slot.is-now {
    border: 2px dashed var(--accent);
  }

  .feedback,
  .line {
    min-height: 24px;
    margin: 0;
    color: var(--ink-body);
    text-align: center;
  }

  .pad {
    display: grid;
    grid-template-columns: repeat(12, minmax(0, 1fr));
    gap: var(--space-2);
    width: 100%;
  }

  .note {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 72px;
    padding: 0;
    border: 1px solid var(--line-strong);
    border-radius: var(--radius-md);
    background: var(--surface);
    font-family: var(--font-display);
    font-size: 20px;
    line-height: 22px;
    font-weight: 600;
    color: var(--ink);
    cursor: pointer;
    touch-action: manipulation;
  }

  .note.is-acc {
    background: var(--surface-subtle);
    font-size: 16px;
    line-height: 19px;
  }

  .note small {
    font-size: 14px;
    font-weight: 500;
    color: var(--ink-muted);
  }

  .note.is-used {
    color: var(--line-control);
    border-color: var(--line);
  }

  .note.is-miss {
    border: 2px solid var(--accent);
  }

  .note:disabled {
    cursor: default;
  }

  .note:focus-visible,
  .btn:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .actions {
    display: flex;
    gap: var(--space-3);
  }

  .btn {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    height: 48px;
    padding: 0 20px;
    border: 1px solid var(--line);
    border-radius: var(--radius-pill);
    background: var(--surface);
    color: var(--ink);
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 600;
    cursor: pointer;
  }

  .btn.ink {
    background: var(--surface-inverse);
    border-color: var(--surface-inverse);
    color: var(--on-inverse);
  }

  .btn kbd {
    font-family: var(--font-body);
    font-size: 12px;
    font-weight: 400;
    opacity: 0.62;
  }

  @media (max-width: 720px) {
    .stage {
      gap: var(--space-4);
      padding: var(--space-4) var(--space-4) var(--space-8);
    }

    .boxes {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .box b {
      font-size: 20px;
      line-height: 24px;
    }

    .card {
      gap: var(--space-5, 20px);
      padding: var(--space-6) var(--space-4);
    }

    .q {
      font-size: 30px;
      line-height: 36px;
    }

    .slots {
      grid-template-columns: repeat(var(--n, 7), minmax(0, 1fr));
      gap: 5px;
    }

    .slot {
      height: 52px;
      font-size: 18px;
    }

    .pad {
      grid-template-columns: repeat(6, minmax(0, 1fr));
      gap: 6px;
    }

    .note {
      height: 56px;
      font-size: 18px;
    }

    .note.is-acc {
      font-size: 14px;
      line-height: 16px;
    }

    .note small {
      font-size: 12px;
    }
  }
</style>
