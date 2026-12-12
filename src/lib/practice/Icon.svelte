<script>
  /** The few stroke icons the Practice page uses, drawn at 24×24. */
  let { name, size = 16 } = $props();
</script>

<svg
  aria-hidden="true"
  viewBox="0 0 24 24"
  width={size}
  height={size}
  fill="none"
  stroke="currentColor"
  stroke-width="1.75"
  stroke-linecap="round"
  stroke-linejoin="round">
  {#if name === "play"}
    <path d="M7 4.5v15l12.5-7.5z" fill="currentColor" stroke="none" />
  {:else if name === "pause"}
    <rect x="6" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none" />
    <rect x="14" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none" />
  {:else if name === "stop"}
    <rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor" stroke="none" />
  {:else if name === "minus"}
    <path d="M5 12h14" />
  {:else if name === "plus"}
    <path d="M12 5v14M5 12h14" />
  {:else if name === "edit"}
    <path d="M4 20h4L19 9l-4-4L4 16z" />
  {:else if name === "metronome"}
    <path d="M9 3h6l4 18H5z" /><path d="M12 15l5-9" />
  {:else if name === "timer"}
    <circle cx="12" cy="12" r="8.5" /><path d="M12 7.5v4.5l3 2" />
  {:else if name === "loop"}
    <path d="M17 2l3 3-3 3" /><path d="M4 11V9a4 4 0 0 1 4-4h12" /><path d="M7 22l-3-3 3-3" /><path d="M20 13v2a4 4 0 0 1-4 4H4" />
  {:else if name === "dice"}
    <rect x="4" y="4" width="16" height="16" rx="3" /><circle cx="9" cy="9" r="1.2" fill="currentColor" stroke="none" /><circle cx="15" cy="9" r="1.2" fill="currentColor" stroke="none" /><circle cx="9" cy="15" r="1.2" fill="currentColor" stroke="none" /><circle cx="15" cy="15" r="1.2" fill="currentColor" stroke="none" />
  {:else if name === "check"}
    <path d="M6 12.5l4 4 8-9" />
  {/if}
</svg>
