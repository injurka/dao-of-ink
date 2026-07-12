<script setup lang="ts">
</script>

<template>
  <div class="shop-view page-container">
    <header class="page-header">
      <h1 class="page-title">
        Лавка / Shop
      </h1>
      <p class="page-description">
        Добро пожаловать в лавку каллиграфа. Здесь вы можете приобрести изысканные кисти, качественную рисовую бумагу, ароматную тушь и другие редкие принадлежности для вашего искусства.
      </p>
    </header>

    <div class="navigation-panel">
      <RouterLink to="/craft" class="nav-btn">
        Верстак каллиграфа / Crafting Desk
      </RouterLink>
      <RouterLink to="/research" class="nav-btn">
        Стол исследований / Research Desk
      </RouterLink>
      <RouterLink to="/archive" class="nav-btn">
        Архив / Archive
      </RouterLink>
    </div>
  </div>
</template>

<style scoped lang="scss">
.page-container {
  padding: 40px;
  display: flex;
  flex-direction: column;
  gap: 32px;
  max-width: 800px;
  margin: 0 auto;
}

.page-header {
  border-bottom: 1px solid rgba(209, 143, 82, 0.15);
  padding-bottom: 20px;
}

.page-title {
  font-family: 'Cinzel', serif;
  font-size: 2.5rem;
  color: #d18f52;
  margin-bottom: 12px;
}

.page-description {
  font-size: 1.1rem;
  line-height: 1.6;
  color: var(--fg-primary-color);
  opacity: 0.85;
}

.navigation-panel {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
  margin-top: 20px;
}

.nav-btn {
  display: inline-block;
  padding: 12px 24px;
  background: rgba(209, 143, 82, 0.1);
  border: 1px solid rgba(209, 143, 82, 0.3);
  border-radius: 8px;
  color: #d18f52;
  text-decoration: none;
  font-weight: 500;
  transition: all 0.3s ease;

  &:hover {
    background: rgba(209, 143, 82, 0.2);
    border-color: rgba(209, 143, 82, 0.5);
    transform: translateY(-2px);
  }

  &:active {
    transform: translateY(0);
  }
}
</style>
