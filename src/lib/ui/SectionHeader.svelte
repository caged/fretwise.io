<script>
  /** Clean Slate SectionHeader: optional eyebrow, a heading and a lead. */
  let { title, lead = "", eyebrow = "", size = "lg", level = 2, children } = $props();
</script>

<header class="cs-sh" class:cs-sh--md={size === "md"}>
  {#if eyebrow}<p class="cs-sh__eyebrow">{eyebrow}</p>{/if}
  <svelte:element this={`h${level}`} class="cs-sh__title">{title}</svelte:element>
  {#if lead}<p class="cs-sh__lead">{lead}</p>{/if}
  {@render children?.()}
</header>
