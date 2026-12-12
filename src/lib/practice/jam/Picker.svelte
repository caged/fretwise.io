<script>
  /**
   * A picker in the progression page's top bar: a button showing a small
   * label over the current value, and a menu of choices under it.
   *
   * `groups` lists the menu's sections; each has its own `selected` id and
   * `onselect`, so one menu can hold more than one setting (the Play menu
   * holds the technique and both patterns). Arrow keys move through the
   * choices, Enter or Space picks one, Escape closes.
   *
   * Pass a `glyph` snippet to show the choices as a row of tiles, each with
   * a small picture over its title.
   *
   * @typedef {{ id: string, title: string, sub?: string }} Option
   * @typedef {{ title?: string, options: Option[], selected: string, onselect: (id: string) => void }} Group
   */
  import { tick } from "svelte";

  /** @type {{ label: string, value: string, groups: Group[], columns?: number, glyph?: import("svelte").Snippet<[Option]> }} */
  let { label, value, groups, columns = 1, glyph } = $props();

  const id = $props.id();
  let open = $state(false);
  let root = $state();
  let trigger = $state();
  let menu = $state();

  const items = () => [...(menu?.querySelectorAll('[role="menuitemradio"]') ?? [])];

  async function show() {
    open = true;
    await tick();
    (menu?.querySelector('[aria-checked="true"]') ?? items()[0])?.focus();
  }

  function close(focusTrigger = true) {
    open = false;
    if (focusTrigger) trigger?.focus();
  }

  function choose(group, optionId) {
    group.onselect(optionId);
    close();
  }

  function onTriggerKey(event) {
    if (event.key === "ArrowDown" && !open) {
      event.preventDefault();
      show();
    }
  }

  function onMenuKey(event) {
    const list = items();
    const at = list.indexOf(document.activeElement);
    const move = (to) => {
      event.preventDefault();
      list[(to + list.length) % list.length]?.focus();
    };
    if (event.key === "ArrowDown" || event.key === "ArrowRight") move(at + 1);
    else if (event.key === "ArrowUp" || event.key === "ArrowLeft") move(at - 1);
    else if (event.key === "Home") move(0);
    else if (event.key === "End") move(list.length - 1);
    else if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "Tab") close(false);
    else if (event.key === " " || event.key === "Enter") {
      // Keep Space from reaching the page's play/stop shortcut.
      event.preventDefault();
      document.activeElement?.click();
    }
  }

  function onOutside(event) {
    if (open && root && !root.contains(event.target)) close(false);
  }
</script>

<svelte:window onpointerdown={onOutside} />

<div class="picker" bind:this={root}>
  <button
    type="button"
    class="trigger"
    bind:this={trigger}
    aria-haspopup="menu"
    aria-expanded={open}
    aria-controls="{id}-menu"
    onclick={() => (open ? close() : show())}
    onkeydown={onTriggerKey}>
    <span class="label">{label}</span>
    <span class="value">{value}</span>
    <svg class="chevron" aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6" /></svg>
  </button>

  {#if open}
    <!-- svelte-ignore a11y_interactive_supports_focus -->
    <div
      id="{id}-menu"
      class="menu"
      role="menu"
      aria-label={label}
      style="--columns: {columns}"
      bind:this={menu}
      onkeydown={onMenuKey}>
      {#each groups as group, g (g)}
        <div class="group" role="group" aria-label={group.title ?? label}>
          {#if group.title}<p class="group-title" aria-hidden="true">{group.title}</p>{/if}
          <div class="options" class:is-grid={!glyph && group.options.length > 6 && !group.options[0].sub} class:is-tiles={glyph}>
            {#each group.options as option (option.id)}
              {@const checked = option.id === group.selected}
              <button
                type="button"
                class="option"
                class:tile={glyph}
                role="menuitemradio"
                aria-checked={checked}
                tabindex="-1"
                onclick={() => choose(group, option.id)}>
                {#if glyph}{@render glyph(option)}{/if}
                <span class="option-title">{option.title}</span>
                {#if option.sub}<span class="option-sub">{option.sub}</span>{/if}
              </button>
            {/each}
          </div>
        </div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .picker {
    position: relative;
  }

  .trigger {
    position: relative;
    display: inline-flex;
    flex-direction: column;
    justify-content: center;
    align-items: flex-start;
    height: 52px;
    box-sizing: border-box;
    padding: 0 36px 0 14px;
    border: 1px solid var(--line);
    border-radius: var(--radius-md);
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .trigger:hover {
    border-color: var(--line-control);
  }

  .trigger[aria-expanded="true"] {
    border-color: var(--ink);
    box-shadow: inset 0 0 0 1px var(--ink);
  }

  .trigger:focus-visible,
  .option:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .label {
    font-family: var(--font-body);
    font-size: 12px;
    line-height: 16px;
    color: var(--ink-muted);
  }

  .value {
    font-family: var(--font-display);
    font-size: 16px;
    line-height: 22px;
    font-weight: 600;
    white-space: nowrap;
  }

  .chevron {
    position: absolute;
    right: 12px;
    top: 50%;
    margin-top: -8px;
    color: var(--ink-muted);
  }

  .menu {
    position: absolute;
    z-index: 30;
    top: calc(100% + 6px);
    left: 0;
    display: grid;
    grid-template-columns: repeat(var(--columns), minmax(180px, 1fr));
    gap: var(--space-4);
    width: max-content;
    max-width: calc(100vw - 32px);
    max-height: min(70vh, 560px);
    overflow: auto;
    box-sizing: border-box;
    padding: var(--space-4);
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--surface);
    box-shadow: 0 12px 40px rgba(0, 0, 0, 0.12);
  }

  .group {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .group-title {
    margin: 0 0 var(--space-2);
    padding: 0 var(--space-3);
    font-family: var(--font-display);
    font-size: 13px;
    line-height: 18px;
    font-weight: 600;
    color: var(--ink-muted);
  }

  .options {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .options.is-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(56px, 1fr));
  }

  .options.is-tiles {
    display: grid;
    grid-template-columns: repeat(var(--tiles, 5), 112px);
    gap: var(--space-2);
  }

  .option {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    box-sizing: border-box;
    width: 100%;
    padding: 10px 12px;
    border: 0;
    border-radius: var(--radius-md);
    background: none;
    color: var(--ink);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .option:hover {
    background: var(--surface-subtle);
  }

  .option[aria-checked="true"] {
    background: var(--accent-soft);
  }

  .option-title {
    font-family: var(--font-display);
    font-size: 16px;
    line-height: 22px;
    font-weight: 600;
  }

  .option.tile {
    align-items: center;
    gap: var(--space-2);
    padding: 14px 8px 10px;
    border: 1px solid var(--line);
    text-align: center;
  }

  .option.tile[aria-checked="true"] {
    border-color: var(--accent);
  }

  .option.tile .option-title {
    font-size: 14px;
    line-height: 18px;
  }

  .option-sub {
    font-size: 14px;
    line-height: 20px;
    color: var(--ink-body);
  }

  /* On a phone the menu spans the screen under its button. */
  @media (max-width: 720px) {
    .menu {
      position: fixed;
      top: auto;
      left: 16px;
      right: 16px;
      width: auto;
      grid-template-columns: 1fr;
    }

    .options.is-tiles {
      grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
    }
  }
</style>
