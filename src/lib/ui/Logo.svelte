<script>
  // Fretwise lockup: the fretted pick (logo canvas option 10) and the
  // Gibson Bold wordmark, outlined so no font is needed. Colours follow the
  // Clean Slate tokens, so it flips with the light and dark themes.
  let { height = 30, title = "Fretwise" } = $props();
</script>

<svg
  class="fw-logo"
  viewBox="0 0 432.4 100"
  height={height}
  width={(height * 432.4) / 100}
  role="img"
  aria-label={title}>
  <defs>
    <clipPath id="fw-logo-frets"><rect width="100" height="34"/><rect y="40" width="100" height="20"/><rect y="66" width="100" height="34"/></clipPath>
  </defs>
  <path class="fw-logo__pick" clip-path="url(#fw-logo-frets)" d="M50 95C46 95 42 92 38 87C26 72 8 52 8 30C8 12 26 4 50 4S92 12 92 30C92 52 74 72 62 87C58 92 54 95 50 95z" />
  <path class="fw-logo__word" transform="translate(123.04 70.29) scale(0.5924)" d="M53 -69H5V0H27.5V-22.7H51.5V-40.5H27.5V-51.2H53ZM113 -26.2C116 -28 124.5 -33 124.5 -47C124.5 -54.5 121 -60.5 116 -64C111 -67.5 104.5 -69 96 -69H66V0H88.6V-23H91.5L102.5 0H128.5ZM101.7 -46C101.7 -43 100.3 -42 99.2 -41.2C98.3 -40.5 96.7 -40 94.2 -40H88.5V-52H94.2C96.7 -52 98.2 -51.5 99.2 -50.7C100.2 -50 101.7 -49 101.7 -46ZM188 -18H160.5V-26H185.5V-43.7H160.5V-51.2H187V-69H138V0H188ZM252.1 -69H197V-51.4H213.2V0H235.8V-51.4H252.1ZM337.1 -69 328.6 -30.5 320.1 -69H297.6L289.1 -30.5L280.6 -69H257.1L276.6 0H299.6L308.8 -39L318.1 0H341.1L360.6 -69ZM393.2 -69H370.6V0H393.2ZM460.2 -22.7C460.2 -30 457.2 -34.7 453.7 -37.7C450.2 -40.7 444.6 -42.7 442.2 -43.5C439.8 -44.3 435.6 -45.5 434 -46C432.4 -46.5 429.2 -47.2 429.2 -49.2C429.2 -51.3 431.2 -52 434.8 -52C438.4 -52 446 -50 451.2 -45.4L459.8 -61.4C453.8 -66.4 444.4 -69.7 435.2 -69.7C426 -69.7 419.1 -67.2 414.9 -63.7C410.8 -60.3 406.9 -54.5 406.9 -47C406.9 -39.5 409.7 -35.3 413.2 -32.3C416.7 -29.3 420.7 -28 422.7 -27.2C424.7 -26.5 430.2 -24.7 432.7 -24C435.2 -23.2 437.7 -22.4 437.7 -20.4C437.7 -18.4 435.6 -17.5 432.6 -17.5C429.6 -17.5 420.6 -19.6 414.2 -25L404.2 -8C413.6 -1 422.8 1.2 430.8 1.2C438.8 1.2 445.7 -0.5 451.2 -4.7C456.7 -9 460.2 -15.5 460.2 -22.7ZM522.2 -18H494.7V-26H519.7V-43.7H494.7V-51.2H521.2V-69H472.2V0H522.2Z" />
</svg>

<style>
  .fw-logo {
    display: block;
  }

  .fw-logo__pick {
    fill: var(--accent);
  }

  .fw-logo__word {
    fill: var(--ink);
  }
</style>
