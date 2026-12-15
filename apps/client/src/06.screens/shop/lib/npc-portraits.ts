import type { CustomerData } from '@dao-of-ink/data'
import npcBazaarMerchant from '../assets/npc-bazaar-merchant.webp'
import npcCourier from '../assets/npc-courier.webp'
import npcElderGrandma from '../assets/npc-elder-grandma.webp'
import npcGardener from '../assets/npc-gardener.webp'
import npcInspector from '../assets/npc-inspector.webp'
import npcMonk from '../assets/npc-monk.webp'
import npcScrollKeeper from '../assets/npc-scroll-keeper.webp'
import npcTraveler from '../assets/npc-traveler.webp'
import npcVillager from '../assets/npc-villager.webp'

const CUSTOMER_SPRITES: Record<string, string> = {
  'NPC-farmer-day1': npcTraveler,
  'NPC-farmer-01': npcTraveler,
  'NPC-gardener-sun': npcGardener,
  'NPC-carpenter-01': npcTraveler,
  'NPC-gardener-01': npcGardener,
  'NPC-forester-01': npcTraveler,
  'NPC-blacksmith-01': npcTraveler,
  'NPC-herald-01': npcCourier,
  'NPC-guard-01': npcTraveler,
  'NPC-miner-01': npcTraveler,
  'NPC-poet-01': npcScrollKeeper,
  'NPC-scout-01': npcCourier,
  'NPC-vip-matchmaker': npcElderGrandma,
  'NPC-vip-general': npcTraveler,
  'NPC-vip-scholar': npcInspector,
  'NPC-vip-envoy': npcInspector,
  'NPC-amulet-tea': npcBazaarMerchant,
  'NPC-amulet-neg': npcMonk,
  'NPC-amulet-time': npcScrollKeeper,
  'NPC-amulet-vip': npcInspector,
}

const ROLE_SPRITES: Record<string, string> = {
  'i-mdi-terrain': npcGardener,
  'i-mdi-basket-outline': npcVillager,
  'i-mdi-sail-boat': npcTraveler,
  'i-mdi-book-open-variant': npcScrollKeeper,
  'i-mdi-fire': npcTraveler,
  'i-mdi-hammer': npcTraveler,
  'i-mdi-shield-outline': npcTraveler,
  'i-mdi-bullhorn-outline': npcCourier,
  'i-mdi-book-open-outline': npcScrollKeeper,
  'i-mdi-calendar-blank-outline': npcScrollKeeper,
  'i-mdi-comment-question-outline': npcScrollKeeper,
  'i-mdi-compass-outline': npcTraveler,
  'i-mdi-email-outline': npcCourier,
  'i-mdi-ferry': npcTraveler,
  'i-mdi-flower-outline': npcGardener,
  'i-mdi-kettle-outline': npcBazaarMerchant,
  'i-mdi-map-outline': npcTraveler,
  'i-mdi-moon-waning-crescent': npcTraveler,
  'i-mdi-needle': npcElderGrandma,
  'i-mdi-notebook-outline': npcScrollKeeper,
  'i-mdi-package-variant-closed': npcBazaarMerchant,
  'i-mdi-school-outline': npcScrollKeeper,
  'i-mdi-script-text-outline': npcScrollKeeper,
  'i-mdi-sign-direction': npcCourier,
  'i-mdi-tea-outline': npcBazaarMerchant,
  'i-mdi-water-outline': npcGardener,
  'i-mdi-white-balance-sunny': npcGardener,
}

export const MERCHANT_SPRITE = npcMonk
export const COURIER_SPRITE = npcCourier
export const INSPECTOR_SPRITE = npcInspector
export const BAZAAR_GUEST_SPRITE = npcBazaarMerchant

const CAMPAIGN_SPRITES = { farmer: npcTraveler, craftsman: npcTraveler, scholar: npcScrollKeeper }

const ALL_SHOP_SPRITES = [
  npcVillager,
  npcTraveler,
  npcGardener,
  npcScrollKeeper,
  npcMonk,
  npcCourier,
  npcInspector,
  npcBazaarMerchant,
  npcElderGrandma,
]
const warmSprites = new Set<string>()

/** Греет спрайты лавки: новый гость должен появляться, а не подгружаться на глазах. */
export function preloadShopSprites(): void {
  for (const src of ALL_SHOP_SPRITES) {
    if (warmSprites.has(src))
      continue

    warmSprites.add(src)

    const image = new Image()
    image.src = src

    if (typeof image.decode === 'function')
      void image.decode().catch(() => {})
  }
}

export function getCustomerSprite(customer: CustomerData | null): string {
  if (!customer)
    return npcVillager

  return CUSTOMER_SPRITES[customer.id]
    ?? ROLE_SPRITES[customer.icon]
    ?? (customer.campaign && CAMPAIGN_SPRITES[customer.campaign.portrait])
    ?? npcVillager
}
