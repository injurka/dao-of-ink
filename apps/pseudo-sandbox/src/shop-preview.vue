<script setup lang="ts">
import type { previewShop, ShopVisitView } from './scenario'
import { getSpellFormulaById } from '@dao-of-ink/domain'
import { getCustomerRequest } from './scenario'

interface Props {
  visits: ShopVisitView[]
  preview: ReturnType<typeof previewShop> | null
}

defineProps<Props>()
const day = defineModel<number>('day', { required: true })
</script>

<template>
  <section class="panel shop-preview" aria-labelledby="shop-heading">
    <header class="panel-header">
      <div>
        <h2 id="shop-heading">
          Очередь лавки
        </h2>
        <p v-if="preview">
          При открытии дня<span v-if="preview.roster"> · ростер главы {{ preview.roster.chapter }} · лимит {{ preview.roster.visitorsPerDay }}</span>
        </p>
        <p v-else>
          Учебный сценарий
        </p>
      </div>
      <label v-if="preview" class="day-control">
        Игровой день
        <input
          v-model.number="day"
          type="number"
          min="1"
          step="1"
        >
      </label>
      <span v-else class="panel-count">{{ visits.length }}</span>
    </header>

    <ol v-if="visits.length" class="visit-list">
      <li v-for="visit in visits" :key="visit.id">
        <details class="visit">
          <summary>
            <span class="visit-mark" :class="{ 'visit-mark--merchant': visit.kind === 'merchant' }" aria-hidden="true">{{ visit.kind === 'merchant' ? '商' : '客' }}</span>
            <span class="visit-name">
              <strong>{{ visit.name }}</strong>
              <small>{{ visit.label }}</small>
            </span>
            <span class="visit-request" lang="zh">{{ visit.request }}</span>
          </summary>
          <div class="visit-details">
            <p v-if="visit.description">
              {{ visit.description }}
            </p>
            <p v-if="visit.customer?.studyLine">
              {{ visit.customer.studyLine.pinyin }} · {{ visit.customer.studyLine.translation }}
            </p>
            <p v-if="visit.customer?.requiredFormulaId">
              Формула «{{ getSpellFormulaById(visit.customer.requiredFormulaId)?.title ?? visit.customer.requiredFormulaId }}»
            </p>
            <p v-if="visit.customer">
              +{{ visit.customer.reward.copper }} меди · +{{ visit.customer.reward.reputation }} Дао
            </p>
            <p v-else-if="!visit.description">
              Предлагает {{ visit.request }}
            </p>
            <code>{{ visit.id }}</code>
          </div>
        </details>
      </li>
    </ol>
    <p v-else class="empty">
      На этом этапе у прилавка никого нет.
    </p>

    <template v-if="preview">
      <details class="disclosure">
        <summary>Подходящие обычные и особые гости <span class="count">{{ preview.eligible.length }}</span></summary>
        <ul v-if="preview.eligible.length" class="candidate-list">
          <li v-for="{ customer } in preview.eligible" :key="customer.id">
            <span>{{ customer.name }} <small v-if="customer.kind === 'special'">особый</small></span>
            <span class="candidate-request" lang="zh">{{ getCustomerRequest(customer) }}</span>
          </li>
        </ul>
        <p v-else class="empty">
          С этим набором знаков, формул и Дао подходящих заказов нет.
        </p>
      </details>
      <details class="disclosure">
        <summary>Закрытые заказы <span class="count">{{ preview.blocked.length }}</span></summary>
        <ul class="candidate-list">
          <li v-for="{ customer, blockers } in preview.blocked" :key="customer.id">
            <span>
              {{ customer.name }}
              <small v-if="blockers.reputation">Дао от {{ customer.minReputation }}</small>
              <small v-if="blockers.request">Нужны {{ customer.requiredFormulaId ? 'знаки или формула' : 'знаки' }}</small>
            </span>
            <span class="candidate-request" lang="zh">{{ getCustomerRequest(customer) }}</span>
          </li>
        </ul>
      </details>
    </template>
  </section>
</template>
