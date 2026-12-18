<script>
  /** The big round play button every practice page uses: accent fill, white icon. */
  import Icon from "../Icon.svelte";

  let { playing = false, onclick } = $props();
</script>

<button type="button" class="play" aria-label={playing ? "Pause" : "Play"} {onclick}>
  <Icon name={playing ? "pause" : "play"} size={24} />
</button>

<style>
  .play {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 56px;
    height: 56px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: var(--accent);
    color: #fff;
    cursor: pointer;
    flex: none;
  }

  .play:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
</style>
