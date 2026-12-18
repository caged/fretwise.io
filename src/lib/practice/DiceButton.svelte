<script>
  /**
   * The dice button at the start of every practice page's top bar: rolls
   * the die and asks the page for a new random set-up.
   */
  import Dice from "./jam/Dice.svelte";

  let { label, onroll } = $props();

  let dice;
  function roll() {
    dice?.roll();
    onroll();
  }
</script>

<button type="button" class="dice-button" aria-label={label} title={label} onclick={roll}>
  <Dice bind:this={dice} />
</button>

<style>
  .dice-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    box-sizing: border-box;
    padding: 0;
    border-radius: 50%;
    border: 1px solid var(--line);
    background: #f1ece3;
    color: var(--ink);
    cursor: pointer;
    flex: none;
  }

  .dice-button:hover {
    border-color: var(--line-control);
  }

  .dice-button:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
</style>
