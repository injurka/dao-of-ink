<template>
  <div aria-hidden="true" class="brass-inlay">
    <svg
      v-for="i in 4"
      :key="i"
      viewBox="0 0 42 42"
      fill="none"
      stroke="currentColor"
    >
      <path d="M41 3H23v5H8v15H3v18M41 6H29v5H16v5h-5V29H6v12" />
      <path d="M3 19V9q0-6 6-6h10M8 15h7V8" stroke-width="2.5" />
      <path d="M22 14l3 3-3 3-3-3zM14 22l3 3 3-3-3-3z" fill="currentColor" stroke="none" />
    </svg>
  </div>
</template>

<style scoped>
.brass-inlay {
  pointer-events: none;
  position: absolute;
  inset: 0.1rem;
  z-index: 1;
  color: #dea454;
}
.brass-inlay svg {
  position: absolute;
  width: 2rem;
  height: 2rem;
  filter: drop-shadow(0 1px 1px #351504);
}
.brass-inlay svg:nth-child(2) {
  right: 0;
  scale: -1 1;
}
.brass-inlay svg:nth-child(3) {
  right: 0;
  bottom: 0;
  scale: -1 -1;
}
.brass-inlay svg:nth-child(4) {
  bottom: 0;
  scale: 1 -1;
}
</style>
