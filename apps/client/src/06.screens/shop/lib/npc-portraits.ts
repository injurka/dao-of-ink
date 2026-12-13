import type { CustomerData } from '@dao-of-ink/data'
import npcGardener from '../assets/npc-gardener.png'
import npcMonk from '../assets/npc-monk.png'
import npcScrollKeeper from '../assets/npc-scroll-keeper.png'
import npcTraveler from '../assets/npc-traveler.png'
import npcVillager from '../assets/npc-villager.png'

const CUSTOMER_SPRITES: Record<string, string> = {
  'NPC-farmer-day1': npcTraveler,
  'NPC-farmer-01': npcTraveler,
  'NPC-gardener-sun': npcGardener,
  'NPC-carpenter-01': npcTraveler,
  'NPC-gardener-01': npcGardener,
  'NPC-forester-01': npcTraveler,
  'NPC-blacksmith-01': npcTraveler,
  'NPC-herald-01': npcTraveler,
  'NPC-guard-01': npcTraveler,
  'NPC-miner-01': npcTraveler,
  'NPC-poet-01': npcScrollKeeper,
  'NPC-scout-01': npcScrollKeeper,
  'NPC-vip-matchmaker': npcVillager,
  'NPC-vip-general': npcTraveler,
  'NPC-vip-scholar': npcScrollKeeper,
  'NPC-vip-envoy': npcScrollKeeper,
  'NPC-amulet-tea': npcTraveler,
  'NPC-amulet-neg': npcMonk,
  'NPC-amulet-time': npcScrollKeeper,
  'NPC-amulet-vip': npcScrollKeeper,
}

const ROLE_SPRITES: Record<string, string> = {
  'i-mdi-terrain': npcGardener,
  'i-mdi-basket-outline': npcVillager,
  'i-mdi-sail-boat': npcTraveler,
  'i-mdi-book-open-variant': npcScrollKeeper,
  'i-mdi-fire': npcTraveler,
  'i-mdi-hammer': npcTraveler,
  'i-mdi-shield-outline': npcTraveler,
  'i-mdi-bullhorn-outline': npcTraveler,
}

export const MERCHANT_SPRITE = npcMonk

const CAMPAIGN_SPRITES = { farmer: npcTraveler, craftsman: npcTraveler, scholar: npcScrollKeeper }

export function getCustomerSprite(customer: CustomerData | null): string {
  if (!customer)
    return npcVillager

  return CUSTOMER_SPRITES[customer.id]
    ?? ROLE_SPRITES[customer.icon]
    ?? (customer.campaign && CAMPAIGN_SPRITES[customer.campaign.portrait])
    ?? npcVillager
}
