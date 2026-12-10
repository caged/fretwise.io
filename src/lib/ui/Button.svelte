<script>
  /**
   * Clean Slate Button. Renders an <a> when given href, otherwise a
   * <button type="button">. Link buttons get the trailing arrow by default.
   */
  let {
    variant = "primary",
    size = "md",
    href = undefined,
    arrow = undefined,
    class: className = "",
    children,
    ...rest
  } = $props();

  const showArrow = $derived(arrow ?? variant === "link");
  const classes = $derived(
    ["cs-btn", `cs-btn--${variant}`, size === "lg" && "cs-btn--lg", className]
      .filter(Boolean)
      .join(" "),
  );
</script>

{#snippet arrowIcon()}
  <svg
    class="cs-arrow"
    viewBox="0 0 16 16"
    width="16"
    height="16"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    stroke-width="1.5"
    stroke-linecap="round"
    stroke-linejoin="round"><path d="M3 8h10M9 4l4 4-4 4" /></svg>
{/snippet}

{#if href}
  <a {href} class={classes} {...rest}>
    {@render children?.()}
    {#if showArrow}{@render arrowIcon()}{/if}
  </a>
{:else}
  <button type="button" class={classes} {...rest}>
    {@render children?.()}
    {#if showArrow}{@render arrowIcon()}{/if}
  </button>
{/if}
