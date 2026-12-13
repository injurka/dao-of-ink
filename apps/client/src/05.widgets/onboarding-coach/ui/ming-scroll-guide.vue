<script setup lang="ts">
import GuideDialog from './guide-dialog.vue'

const emit = defineEmits<{ close: [] }>()
</script>

<template>
  <GuideDialog title="Как провести Ци в Свитке Света" @close="emit('close')">
    <figure class="mx-0 mb-0 mt-4 rounded-xl border border-amber-200/22 bg-[#15100c] p-3 sm:p-4">
      <figcaption class="text-sm leading-relaxed text-stone-200">
        <strong class="block text-amber-100">Один знак входит в другой</strong>
        В <span lang="zh-Hans">明</span> есть <span lang="zh-Hans" class="text-amber-300">日</span> и <span lang="zh-Hans" class="text-emerald-300">月</span>. Потоки Ци связывают их с <span lang="zh-Hans">明</span> в соседней ячейке.
      </figcaption>

      <div class="mx-auto mt-3 grid max-w-86 grid-cols-[auto_1fr_auto_1fr_auto] items-start text-center" aria-hidden="true">
        <div>
          <span lang="zh-Hans" class="grid size-13 place-items-center rounded-lg border border-amber-300/50 bg-amber-300/12 text-3xl leading-none text-amber-300 sm:size-16 sm:text-4xl">日</span>
          <span class="mt-1.5 block text-xs text-stone-300">Слева</span>
        </div>
        <span class="relative z-1 mt-6.5 h-0.5 bg-amber-300 shadow-[0_0_8px_#fcd34d99] sm:mt-8" />
        <div>
          <span class="grid h-13 w-16 place-items-center rounded-lg border border-[#9d7753] bg-[#2b2118] sm:h-16 sm:w-20">
            <span lang="zh-Hans" class="glyph-split text-4xl leading-none sm:text-5xl">明</span>
          </span>
          <span class="mt-1.5 block text-xs text-stone-300">Центр</span>
        </div>
        <span class="relative z-1 mt-6.5 h-0.5 bg-emerald-300 shadow-[0_0_8px_#6ee7b799] sm:mt-8" />
        <div>
          <span lang="zh-Hans" class="grid size-13 place-items-center rounded-lg border border-emerald-300/50 bg-emerald-300/12 text-3xl leading-none text-emerald-300 sm:size-16 sm:text-4xl">月</span>
          <span class="mt-1.5 block text-xs text-stone-300">Справа</span>
        </div>
      </div>
    </figure>

    <figure class="mx-0 mb-0 mt-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border border-amber-200/15 bg-[#15100c] p-3 sm:px-4">
      <figcaption class="text-sm leading-relaxed text-stone-200">
        <strong class="block text-amber-100">У знаков есть общий ключ</strong>
        Ключ <span lang="zh-Hans" class="text-amber-300">日</span> связывает <span lang="zh-Hans">明</span> и <span lang="zh-Hans">时</span>.
      </figcaption>
      <div class="flex shrink-0 items-center" aria-hidden="true">
        <span class="grid size-10 place-items-center rounded-md border border-amber-300/30 bg-[#2b2118]">
          <span lang="zh-Hans" class="glyph-split shared-key text-2xl leading-none">明</span>
        </span>
        <span class="h-0.5 w-5 bg-amber-300 shadow-[0_0_8px_#fcd34d99]" />
        <span class="grid size-10 place-items-center rounded-md border border-amber-300/30 bg-[#2b2118]">
          <span lang="zh-Hans" class="glyph-split shared-key text-2xl leading-none">时</span>
        </span>
      </div>
    </figure>

    <p class="mb-0 mt-4 text-sm leading-relaxed text-stone-200">
      Выберите <span lang="zh-Hans">日</span> для левой ячейки и <span lang="zh-Hans">月</span> для правой. Недостающую табличку можно написать в «Каллиграфии».
    </p>
    <p class="mb-4 mt-2 text-sm leading-relaxed text-stone-200">
      Две связи завершают свиток. Таблички расходуются, а <span lang="zh-Hans">明</span> открывается для письма.
    </p>

    <div class="flex justify-end">
      <button
        type="button"
        autofocus
        class="rounded-lg border border-amber-200/60 bg-amber-200 px-3 py-2 text-sm font-semibold text-[#382010] hover:bg-amber-100"
        @click="emit('close')"
      >
        К свитку
      </button>
    </div>
  </GuideDialog>
</template>

<style scoped>
.glyph-split {
  --right-component-color: #6ee7b7;
  background: linear-gradient(90deg, #fcd34d 50%, var(--right-component-color) 50%);
  background-clip: text;
  color: transparent;
}

.shared-key {
  --right-component-color: #d6d3d1;
}
</style>
