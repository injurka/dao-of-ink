<script setup lang="ts">
</script>

<template>
  <div class="archive-view page-container">
    <header class="page-header">
      <h1 class="page-title">
        Архив / Archive
      </h1>
      <p class="page-description">
        Хранилище вашего наследия. Здесь вы можете созерцать свои прошлые шедевры, просматривать коллекцию завершенных свитков и отслеживать прогресс в изучении иероглифов и техник.
      </p>
    </header>

    <div class="navigation-panel">
      <RouterLink to="/shop" class="nav-btn">
        Лавка / Shop
      </RouterLink>
      <RouterLink to="/craft" class="nav-btn">
        Верстак каллиграфа / Crafting Desk
      </RouterLink>
      <RouterLink to="/research" class="nav-btn">
        Стол исследований / Research Desk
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
