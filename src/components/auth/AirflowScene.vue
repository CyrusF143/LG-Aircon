<script setup>
// Decorative backdrop for the sign-in brand panel: a wall-mounted aircon with
// cool air streaming out. Purely visual (aria-hidden); motion stops under
// prefers-reduced-motion.

// The unit sits right of centre, mid-height (`xMaxYMid slice`), beside the
// feature list. On narrow panels it would sit behind that list, so the parent
// (an inline-size container) hides the unit, streams and particles under 680 px.
// Airflow streams: start under the louver, fan out and down.
const streams = [
  { d: 'M500 470 C 495 540, 460 600, 430 680 S 380 820, 350 900', w: 3, delay: 0 },
  { d: 'M560 475 C 560 560, 545 640, 540 720 S 530 840, 525 900', w: 2.5, delay: -0.6 },
  { d: 'M620 475 C 625 560, 640 640, 655 720 S 690 840, 705 900', w: 3, delay: -1.2 },
  { d: 'M690 470 C 710 540, 750 600, 780 670 S 830 790, 860 860', w: 2.5, delay: -1.8 },
  { d: 'M460 465 C 430 520, 380 560, 340 620 S 270 720, 230 790', w: 2, delay: -0.9 },
  { d: 'M730 465 C 770 510, 820 540, 860 580', w: 2, delay: -1.5 },
]
// Drifting cool particles.
const flakes = Array.from({ length: 18 }, (_, i) => ({
  x: 420 + ((i * 97) % 360),
  y: 500 + ((i * 53) % 330),
  r: 1.5 + (i % 3),
  dur: 6 + (i % 5),
  delay: -(i * 0.7),
}))
</script>

<template>
  <svg
    viewBox="0 0 800 900"
    preserveAspectRatio="xMaxYMid slice"
    aria-hidden="true"
    class="airflow"
  >
    <defs>
      <radialGradient id="af-glow" cx="75%" cy="48%" r="55%">
        <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.35" />
        <stop offset="60%" stop-color="#1d4ed8" stop-opacity="0.08" />
        <stop offset="100%" stop-color="#051334" stop-opacity="0" />
      </radialGradient>
      <linearGradient id="af-unit" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#f8fbff" />
        <stop offset="100%" stop-color="#d7e3f4" />
      </linearGradient>
      <linearGradient id="af-stream" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#7dd3fc" stop-opacity="0.95" />
        <stop offset="100%" stop-color="#38bdf8" stop-opacity="0" />
      </linearGradient>
      <pattern id="af-grid" width="40" height="40" patternUnits="userSpaceOnUse">
        <path d="M40 0H0V40" fill="none" stroke="#ffffff" stroke-opacity="0.035" />
      </pattern>
    </defs>

    <rect width="800" height="900" fill="#051334" />
    <rect width="800" height="900" fill="url(#af-grid)" />
    <rect width="800" height="900" fill="url(#af-glow)" />

    <!-- Hidden when the brand panel is narrow or short, where it would cover the text. -->
    <g class="airflow-unit">
      <!-- Air streams -->
      <g fill="none" stroke="url(#af-stream)" stroke-linecap="round">
        <path
          v-for="(s, i) in streams"
          :key="i"
          :d="s.d"
          :stroke-width="s.w"
          class="stream"
          :style="{ animationDelay: `${s.delay}s` }"
        />
      </g>

      <!-- Particles -->
      <g fill="#bae6fd">
        <circle
          v-for="(f, i) in flakes"
          :key="i"
          :cx="f.x"
          :cy="f.y"
          :r="f.r"
          class="flake"
          :style="{ animationDuration: `${f.dur}s`, animationDelay: `${f.delay}s` }"
        />
      </g>

      <!-- Wall unit -->
      <g transform="translate(440 362) scale(0.8)">
        <rect x="0" y="0" width="400" height="130" rx="26" fill="url(#af-unit)" />
        <rect
          x="0"
          y="0"
          width="400"
          height="130"
          rx="26"
          fill="none"
          stroke="#ffffff"
          stroke-opacity="0.6"
        />
        <rect x="24" y="96" width="352" height="12" rx="6" fill="#b8c8de" />
        <rect x="40" y="114" width="320" height="6" rx="3" fill="#0b1f4b" fill-opacity="0.25" />
        <circle cx="356" cy="34" r="5" fill="#22d3ee" class="led" />
        <text
          x="300"
          y="40"
          font-family="Inter Variable, sans-serif"
          font-size="16"
          font-weight="600"
          fill="#64748b"
        >
          24°
        </text>
      </g>
    </g>
  </svg>
</template>

<style scoped>
.airflow {
  display: block;
}
/* Hidden when the brand panel is narrow or short, where it would cover the text. */
@container (max-width: 680px) {
  .airflow-unit {
    display: none;
  }
}
@media (max-height: 760px) {
  .airflow-unit {
    display: none;
  }
}
.stream {
  stroke-dasharray: 18 26;
  animation: flow 2.4s linear infinite;
  opacity: 0.85;
}
.flake {
  animation: drift ease-in-out infinite;
  opacity: 0;
}
.led {
  animation: blink 2.6s ease-in-out infinite;
}
@keyframes flow {
  to {
    stroke-dashoffset: -88;
  }
}
@keyframes drift {
  0% {
    transform: translateY(-20px);
    opacity: 0;
  }
  20% {
    opacity: 0.8;
  }
  100% {
    transform: translateY(120px);
    opacity: 0;
  }
}
@keyframes blink {
  50% {
    opacity: 0.35;
  }
}
@media (prefers-reduced-motion: reduce) {
  .stream,
  .flake,
  .led {
    animation: none;
  }
  .flake {
    opacity: 0.5;
  }
}
</style>
