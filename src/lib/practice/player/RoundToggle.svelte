<script>
  /** A round on/off button with an icon, such as the click or the count-in. */
  import Icon from "../Icon.svelte";

  let { pressed = $bindable(false), icon, label } = $props();
</script>

<button type="button" class="round" aria-pressed={pressed} aria-label={label} title={label} onclick={() => (pressed = !pressed)}>
  <Icon name={icon} size={18} />
</button>

<style>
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

  .round:hover {
    border-color: var(--line-control);
  }

  .round[aria-pressed="true"] {
    background: var(--surface-inverse);
    border-color: var(--surface-inverse);
    color: var(--on-inverse);
  }

  .round:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
</style>
