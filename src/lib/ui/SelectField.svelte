<script>
  /** A labelled select in the Clean Slate input style. */
  let { id, label, value = $bindable(), options = [], name = undefined } = $props();
</script>

<div class="fw-field">
  <label for={id}>{label}</label>
  <select {id} {name} class="fw-select" bind:value>
    {#each options as option (option.value)}
      <option value={option.value} disabled={option.disabled}>{option.label}</option>
    {/each}
  </select>
</div>
