import { defineStore } from 'pinia'
import { ref } from 'vue'

export const usePlayerStore = defineStore('player', () => {
  // State
  const coins = ref(0)
  const ink = ref(0)
  const daoPoints = ref(0)

  // Actions
  function spendInk(amount: number): boolean {
    if (amount < 0) {
      return false
    }
    if (ink.value < amount) {
      throw new Error('Insufficient ink')
    }
    ink.value -= amount
    return true
  }

  function changeCurrency(type: 'coins' | 'ink' | 'daoPoints', amount: number) {
    if (type === 'coins') {
      coins.value = Math.max(0, coins.value + amount)
    }
    else if (type === 'ink') {
      ink.value = Math.max(0, ink.value + amount)
    }
    else if (type === 'daoPoints') {
      daoPoints.value = Math.max(0, daoPoints.value + amount)
    }
  }

  return {
    coins,
    ink,
    daoPoints,
    spendInk,
    changeCurrency,
  }
})
