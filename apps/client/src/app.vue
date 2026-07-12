<script setup lang="ts">
const navItems = [
  { path: '/shop', label: 'Лавка', icon: '🛍' },
  { path: '/craft', label: 'Верстак', icon: '🛠' },
  { path: '/research', label: 'Исследования', icon: '📖' },
  { path: '/archive', label: 'Архив', icon: '🗄' },
]
</script>

<template>
  <div class="game-layout">
    <!-- Боковая навигация -->
    <nav class="side-nav">
      <div class="nav-brand">
        <span class="brand-char">道</span>
      </div>
      <div class="nav-tabs">
        <RouterLink
          v-for="item in navItems"
          :key="item.path"
          :to="item.path"
          class="nav-tab"
          active-class="nav-tab--active"
        >
          <span class="tab-icon">{{ item.icon }}</span>
          <span class="tab-label">{{ item.label }}</span>
        </RouterLink>
      </div>
    </nav>

    <main class="main-content">
      <RouterView v-slot="{ Component }">
        <Transition
          name="fade"
          mode="out-in"
        >
          <KeepAlive>
            <component :is="Component" />
          </KeepAlive>
        </Transition>
      </RouterView>
    </main>
  </div>
</template>

<style scoped lang="scss">
.game-layout {
  display: flex;
  height: 100vh;
  background: var(--bg-primary-color);
  color: var(--fg-primary-color);
  overflow: hidden;
}

.side-nav {
  display: flex;
  flex-direction: column;
  width: 80px;
  background: var(--bg-inverted-color);
  border-right: 1px solid rgba(255, 255, 255, 0.06);
  flex-shrink: 0;
  padding: 12px 0;
  gap: 8px;
  align-items: center;
}

.nav-brand {
  padding: 10px 0 16px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  width: 100%;
  display: flex;
  justify-content: center;
}

.brand-char {
  font-size: 2rem;
  color: var(--fg-inverted-color);
  opacity: 0.9;
  line-height: 1;
}

.nav-tabs {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
  padding: 8px 8px 0;
}

.nav-tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 10px 4px;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 8px;
  color: rgba(244, 236, 216, 0.5);
  cursor: pointer;
  transition: all 0.2s ease;
  font-family: inherit;
  text-decoration: none;

  &:hover {
    background: rgba(255, 255, 255, 0.06);
    color: var(--fg-inverted-color);
  }

  &--active {
    background: rgba(209, 143, 82, 0.2);
    border-color: rgba(209, 143, 82, 0.3);
    color: #d18f52;
  }
}

.tab-icon {
  font-size: 1.3rem;
  line-height: 1;
}

.tab-label {
  font-size: 0.55rem;
  font-weight: 600;
  letter-spacing: 0.03em;
  text-align: center;
  line-height: 1.2;
}

/* Main */
.main-content {
  flex-grow: 1;
  position: relative;
  overflow: hidden;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
