<script setup lang="ts">
import KitSectionHeader from '~/01.kit/kit-section-header/ui/kit-section-header.vue'
import KitWorkbenchLayout from '~/01.kit/kit-workbench-layout/ui/kit-workbench-layout.vue'
import { useViewportLayout } from '~/02.shared/composables/use-viewport-layout'
import AmuletBackground from './amulet-background.vue'
import AmuletWorkbench from './amulet-workbench.vue'

const { isCompact } = useViewportLayout()
</script>

<template>
  <KitWorkbenchLayout
    :compact="isCompact"
    main-class="col-span-full!"
    class="amulet-desktop bg-[#100d0a] text-stone-100"
  >
    <template #backdrop>
      <AmuletBackground />
    </template>

    <template #header>
      <KitSectionHeader
        seal="符"
        title="Амулеты"
        subtitle="Составляйте фразы из табличек по формулам Дао и запечатывайте амулеты"
        placement="flow"
      />
    </template>

    <AmuletWorkbench />
  </KitWorkbenchLayout>
</template>
