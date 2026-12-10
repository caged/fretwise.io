<script>
  /** Clean Slate Tile: a tinted square link with a centred label. */
  let { href, label } = $props();
</script>

<a class="cs-tile" {href}><span>{label}</span></a>
