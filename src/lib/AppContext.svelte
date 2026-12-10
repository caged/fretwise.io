<script>
  import { setContext } from "svelte";
  import player from "./player.js";
  import { emitNoteOn } from "./noteEvents.js";

  export let volume = 0.5;

  const globalPlayer = player();
  globalPlayer.volume(volume);
  globalPlayer.onNote(emitNoteOn);

  setContext("app", {
    player: globalPlayer,
  });
</script>

<div>
  <slot />
</div>
