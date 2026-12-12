<script>
  /**
   * A small 3D die for the reroll button. `roll()` tumbles it two full
   * turns on each axis and lands it on a random face; with reduced motion
   * it just shows the new face.
   */

  /** Pips per face, on a 3×3 grid numbered 0–8. */
  const PIPS = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };

  /** Where each face sits on the cube, and the cube turn that shows it. */
  const FACES = [
    { value: 1, place: "rotateY(0deg)", show: [0, 0], tone: 0 },
    { value: 6, place: "rotateY(180deg)", show: [0, 180], tone: 12 },
    { value: 3, place: "rotateY(90deg)", show: [0, -90], tone: 9 },
    { value: 4, place: "rotateY(-90deg)", show: [0, 90], tone: 6 },
    { value: 2, place: "rotateX(90deg)", show: [-90, 0], tone: 3 },
    { value: 5, place: "rotateX(-90deg)", show: [90, 0], tone: 14 },
  ];

  let rolls = $state(0);
  let face = $state(FACES[0]);

  const turn = $derived(`rotateX(${rolls * 720 + face.show[0]}deg) rotateY(${rolls * 720 + face.show[1]}deg)`);

  export function roll(random = Math.random) {
    const others = FACES.filter((f) => f !== face);
    face = others[Math.floor(random() * others.length)];
    rolls += 1;
  }
</script>

<span class="scene" aria-hidden="true">
  <span class="tilt">
    <span class="cube" style="transform: {turn}">
      <!-- Inner planes fill the gaps the rounded corners leave. -->
      <span class="core"></span>
      <span class="core" style="transform: rotateX(90deg)"></span>
      <span class="core" style="transform: rotateY(90deg)"></span>
      {#each FACES as f (f.value)}
        <span class="face" style="transform: {f.place} translateZ(9px); --tone: {f.tone}%">
          {#each Array(9) as _, i (i)}
            <span class="pip" class:on={PIPS[f.value].includes(i)}></span>
          {/each}
        </span>
      {/each}
    </span>
  </span>
</span>

<style>
  .scene {
    display: inline-block;
    width: 18px;
    height: 18px;
    perspective: 120px;
  }

  .tilt,
  .cube {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    transform-style: preserve-3d;
  }

  /* A slight resting angle so it reads as a die, not a square. */
  .tilt {
    transform: rotateX(-18deg) rotateY(24deg);
  }

  .cube {
    transition: transform 900ms cubic-bezier(0.2, 0.7, 0.2, 1);
  }

  /* Each face has its own tone and a soft highlight, so the sides read
     apart without outlines. */
  .face {
    --base: color-mix(in srgb, var(--ink) var(--tone), var(--surface));
    position: absolute;
    inset: 0;
    display: grid;
    grid-template: repeat(3, 1fr) / repeat(3, 1fr);
    place-items: center;
    box-sizing: border-box;
    padding: 2.5px;
    border-radius: 3.5px;
    background: radial-gradient(circle at 30% 25%, color-mix(in srgb, white 60%, var(--base)), var(--base) 55%,
        color-mix(in srgb, var(--ink) 12%, var(--base)));
    box-shadow: inset 0 0 1.5px color-mix(in srgb, var(--ink) 30%, transparent);
    backface-visibility: hidden;
  }

  .core {
    position: absolute;
    inset: 1px;
    background: color-mix(in srgb, var(--ink) 18%, var(--surface));
  }

  /* A soft shadow under the die. */
  .scene {
    position: relative;
  }

  .scene::after {
    content: "";
    position: absolute;
    left: 2px;
    right: 2px;
    bottom: -5px;
    height: 4px;
    border-radius: 50%;
    background: radial-gradient(closest-side, color-mix(in srgb, var(--ink) 22%, transparent), transparent);
    pointer-events: none;
  }

  .pip {
    width: 3px;
    height: 3px;
    border-radius: 50%;
  }

  .pip.on {
    background: radial-gradient(circle at 40% 35%, color-mix(in srgb, var(--ink) 70%, var(--surface)), var(--ink));
  }

  @media (prefers-reduced-motion: reduce) {
    .cube {
      transition: none;
    }
  }
</style>
