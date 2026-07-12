import { createRouter, createWebHistory } from 'vue-router'
import ArchivePage from '~/pages/archive.vue'
import CraftingPage from '~/pages/crafting.vue'
import ResearchPage from '~/pages/research.vue'
import ShopPage from '~/pages/shop.vue'

const routes = [
  {
    path: '/',
    redirect: '/shop',
  },
  {
    path: '/shop',
    name: 'Shop',
    component: ShopPage,
  },
  {
    path: '/craft',
    name: 'Craft',
    component: CraftingPage,
  },
  {
    path: '/research',
    name: 'Research',
    component: ResearchPage,
  },
  {
    path: '/archive',
    name: 'Archive',
    component: ArchivePage,
  },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
})

export default router
