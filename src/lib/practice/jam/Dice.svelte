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
    { value: 1, place: "rotateY(0deg)", show: [0, 0] },
    { value: 6, place: "rotateY(180deg)", show: [0, 180] },
    { value: 3, place: "rotateY(90deg)", show: [0, -90] },
    { value: 4, place: "rotateY(-90deg)", show: [0, 90] },
    { value: 2, place: "rotateX(90deg)", show: [-90, 0] },
    { value: 5, place: "rotateX(-90deg)", show: [90, 0] },
  ];

  let rolls = $state(0);
  let face = $state(FACES[0]);

  const turn = $derived(`rotateX(${rolls * 720 + face.show[0]}deg) rotateY(${rolls * 720 + face.show[1]}deg)`);

  export function roll(random = Math.random) {
    const others = FACES.filter((f) => f.value !== face.value);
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
        <span class="face" class:lit={f.value === face.value} style="transform: {f.place} translateZ(9px)">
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

  /* Flat fills, no outlines: the face it lands on is near-white and the
     others a warmer, darker off-white, so the sides read by contrast. */
  .face {
    position: absolute;
    inset: 0;
    display: grid;
    grid-template: repeat(3, 1fr) / repeat(3, 1fr);
    place-items: center;
    box-sizing: border-box;
    padding: 2.5px;
    border-radius: 3.5px;
    background: #e0d8c8;
    backface-visibility: hidden;
    transition: background-color 600ms ease;
  }

  .face.lit {
    background: #fffefb;
  }

  .core {
    position: absolute;
    inset: 0.5px;
    background: #e0d8c8;
  }

  .pip {
    width: 3.4px;
    height: 3.4px;
    border-radius: 50%;
  }

  .pip.on {
    background: #111;
  }

  @media (prefers-reduced-motion: reduce) {
    .cube {
      transition: none;
    }
  }
</style>
