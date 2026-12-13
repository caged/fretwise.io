<script>
  /**
   * The top of a routine block, like the practice pages: the block's
   * heading and its rule on the left, the player (the children) on the
   * right, held at the top of the window as the page scrolls.
   */
  let { title, sub = "", rule = "", aside, children } = $props();
</script>

<div class="top">
  <div class="heading">
    <h2>{title} {#if sub}<span>{sub}</span>{/if}</h2>
    {#if rule}<p class="fw-muted">{rule}</p>{/if}
    {@render aside?.()}
  </div>
  {@render children?.()}
</div>

<style>
  .top {
    position: sticky;
    top: 0;
    z-index: 2;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4) var(--space-6);
    padding: var(--space-4) 0;
    background: var(--tab-ground);
  }

  .heading {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    max-width: 520px;
  }

  h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 28px;
    line-height: 32px;
    font-weight: 600;
    letter-spacing: -0.5px;
    color: var(--ink);
  }

  h2 span {
    color: var(--ink-muted);
  }

  p {
    margin: 0;
    font-size: 14px;
    line-height: 20px;
  }

  @media (max-width: 720px) {
    .top {
      position: static;
    }
  }
</style>
