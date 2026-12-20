<script>
  /** The Mode picker in Fret About It's top bar: switches between the game pages. */
  import { goto } from "$app/navigation";
  import Picker from "$lib/practice/jam/Picker.svelte";

  let { mode } = $props();

  const MODES = [
    { id: "click", title: "Beat the Click", href: "/practice/fret-about-it/click" },
    { id: "flashcards", title: "Flashcards", href: "/practice/fret-about-it/flashcards" },
    { id: "match", title: "Match Pairs", href: "/practice/fret-about-it/match" },
  ];

  const groups = $derived([{ options: MODES, selected: mode, onselect: (id) => id !== mode && goto(MODES.find((m) => m.id === id).href) }]);
</script>

<Picker label="Mode" value={MODES.find((m) => m.id === mode).title} {groups} />
