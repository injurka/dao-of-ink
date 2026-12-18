/**
 * Множитель выплаты за заказ на амулет, до вычета стоимости табличек.
 */
export const AMULET_MARGIN_MULTIPLIER = 2.5

/**
 * Минимальная себестоимость одной таблички в меди для амулетного заказа:
 * 14 туши свободной прописи по цене самой выгодной тушки у монаха (28 / 85 ≈ 4,61),
 * округлённой вверх до целой меди. Длинные фразы (7–9 табличек) не должны
 * приносить меньше, чем стоит потраченная на них тушь.
 */
export const AMULET_TABLET_COST_COPPER = 5

export function getAmuletMaterialFloorCopper(tabletCount: number): number {
  return Math.max(0, Math.round(tabletCount)) * AMULET_TABLET_COST_COPPER
}
