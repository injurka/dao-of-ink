<script setup lang="ts">
interface Props {
  weather?: 'rain' | 'snow'
  scene: 'shop' | 'welcome' | 'writing' | 'amulet' | 'scroll' | 'book'
}

defineProps<Props>()

// Positions in the illustration, independent of the visible crop.
const lamps = {
  shop: [[10.8, 21.8, 19]],
  welcome: [[10.8, 21.8, 19]],
  amulet: [[8.35, 18.5, 23], [91.5, 18.5, 23]],
  book: [[25.5, 14.5, 21], [74.6, 14.5, 21]],
  scroll: [[14.4, 43, 3.8], [85.6, 48, 4], [72.4, 61.6, 2.8], [82.1, 77.5, 6], [20.4, 69, 3], [25.5, 59, 2.4]],
  writing: [],
} as const
</script>

<template>
  <div class="scene-air" aria-hidden="true" :data-art="scene">
    <div class="illustration">
      <i
        v-for="([x, y, size], i) in lamps[scene]"
        :key="i"
        class="lamp"
        :style="{ left: `${x}%`, top: `${y}%`, width: `${size}%`, animationDelay: `${-1.73 * i}s` }"
      />
      <div v-if="weather" class="weather" :class="weather" />
      <div v-else-if="scene === 'shop' || scene === 'welcome'" class="swallows">
        <i v-for="n in 3" :key="n" />
      </div>
      <svg
        v-if="scene === 'amulet'"
        class="incense"
        viewBox="0 0 120 300"
        fill="none"
      >
        <path d="M56 300C58 279 102 267 67 237S1 196 45 150S97 82 35 14" />
        <path d="M56 300C68 262 36 266 46 220S109 166 62 108S4 64 58 2" />
      </svg>
      <div v-if="scene === 'scroll'" class="reflections">
        <i v-for="n in 8" :key="n" :style="{ '--i': n }" />
      </div>
    </div>

    <div class="light" />
    <div v-if="scene !== 'scroll' && scene !== 'amulet'" class="shafts" />
    <div v-if="!weather && (scene === 'shop' || scene === 'writing' || scene === 'welcome')" class="leaves">
      <i
        v-for="n in 6"
        :key="n"
        :style="{ '--i': n, '--offset': `${(n * 37) % 93}%`, '--fall': `${12 + n % 4 * 3}s` }"
      />
    </div>
    <div class="dust">
      <i
        v-for="n in 18"
        :key="n"
        :style="{
          left: `${n * 37 % 97}%`,
          top: `${n * 53 % 91 + 9}%`,
          animationDelay: `${-n * 3.7}s`,
          animationDuration: `${7 + n % 6 * 1.7}s`,
        }"
      />
    </div>
  </div>
</template>

<style scoped src="./pavilion-weather.css"></style>

<style scoped src="./wind.css"></style>

<style scoped src="./workshop-details.css"></style>

<style scoped>
.scene-air {
  position: absolute;
  inset: 0;
  overflow: hidden;
  z-index: 4;
  pointer-events: none;
  container-type: size;
  --glow: #ffd97d;
  --lift: -21cqh;
  --wind: 6cqw;
}

/* Match object-fit: cover, including the bottom-aligned worktables. */
.illustration {
  position: absolute;
  width: max(100cqw, 177.78cqh);
  aspect-ratio: 16 / 9;
  left: 50%;
  top: 50%;
  translate: -50% -50%;
}
:is([data-art='writing'], [data-art='shop']) .illustration {
  top: 100%;
  translate: -50% -100%;
}
[data-art='welcome'] .illustration {
  top: 42%;
  translate: -50% -42%;
}
[data-art='book'] .illustration {
  width: max(100cqw, 179.6cqh);
  aspect-ratio: 1681 / 936;
}

.lamp {
  position: absolute;
  aspect-ratio: 1;
  translate: -50% -50%;
  background: radial-gradient(ellipse 42% 50%, #fffddcd9, #ffdb77bb 14%, #ff982e73 26%, #ff801325 58%, transparent);
  mix-blend-mode: screen;
  animation: lamplight 4.7s ease-in-out infinite;
}
@keyframes lamplight {
  0%,
  100% {
    opacity: 0.8;
    transform: scale(1);
  }
  24%,
  48% {
    opacity: 1;
    transform: scale(1.09);
  }
  36% {
    opacity: 0.89;
    transform: scale(1.03);
  }
  73% {
    opacity: 0.7;
    transform: scale(0.94);
  }
}

.light,
.shafts {
  position: absolute;
  inset: 0;
}
.light {
  background:
    radial-gradient(ellipse at 38% 18%, #ffdb8529, transparent 48%),
    radial-gradient(ellipse at 44% 42%, transparent 46%, #34130763);
}
.shafts {
  background: linear-gradient(
    115deg,
    transparent 14%,
    #fff5bf26 17%,
    transparent 18%,
    #ffe7a859 20%,
    #fff2bb13 24%,
    transparent 25%,
    #fff2bb36 26%,
    transparent 28%,
    #ffdc8636 31%,
    transparent 39%
  );
  mask-image: linear-gradient(160deg, #000 12%, transparent 68%);
  filter: opacity(var(--sun, 1));
  transition: filter var(--light-time, 0s);
  transform-origin: 32% 0;
  animation: sun 17s ease-in-out infinite alternate;
}
@keyframes sun {
  from {
    transform: skewX(4deg);
    opacity: 0.55;
  }
  to {
    transform: skewX(-5deg);
    opacity: 1;
  }
}

.scene-air *,
.scene-air *::before,
.scene-air *::after {
  animation-play-state: var(--scene-play, running) !important;
}
@media (max-width: 760px) {
  .dust i:nth-child(even),
  .leaves i:nth-child(odd) {
    display: none;
  }
}
</style>
