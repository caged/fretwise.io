<script>
  /**
   * Clean Slate Segmented control: a row of pill buttons, one pressed.
   * `options` are { value, label } objects; `value` is bindable.
   */
  let { options = [], value = $bindable(), label, class: className = "" } = $props();
</script>

<div class="cs-seg {className}" role="group" aria-label={label}>
  {#each options as option (option.value)}
    <button
      type="button"
      aria-pressed={option.value === value ? "true" : "false"}
      onclick={() => (value = option.value)}>{option.label}</button>
  {/each}
</div>
