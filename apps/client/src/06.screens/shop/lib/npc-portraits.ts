import type { CustomerData } from '@dao-of-ink/data'
import npcCraftsman from '../assets/npc-craftsman.webp'
import npcFarmer from '../assets/npc-farmer.webp'
import npcImperial from '../assets/npc-imperial.webp'
import npcMonk from '../assets/npc-monk.webp'
import npcScholar from '../assets/npc-scholar.webp'

const CUSTOMER_SPRITES: Record<string, string> = {
  'NPC-farmer-day1': npcFarmer,
  'NPC-farmer-01': npcFarmer,
  'NPC-carpenter-01': npcFarmer,
  'NPC-gardener-01': npcFarmer,
  'NPC-forester-01': npcFarmer,
  'NPC-blacksmith-01': npcCraftsman,
  'NPC-herald-01': npcCraftsman,
  'NPC-guard-01': npcCraftsman,
  'NPC-miner-01': npcCraftsman,
  'NPC-poet-01': npcScholar,
  'NPC-scout-01': npcScholar,
  'NPC-vip-matchmaker': npcImperial,
  'NPC-vip-general': npcMonk,
  'NPC-vip-scholar': npcScholar,
  'NPC-vip-envoy': npcImperial,
  'NPC-amulet-tea': npcCraftsman,
  'NPC-amulet-neg': npcMonk,
  'NPC-amulet-time': npcScholar,
  'NPC-amulet-vip': npcImperial,
}

export const MERCHANT_SPRITE = npcMonk

const CAMPAIGN_SPRITES = { farmer: npcFarmer, craftsman: npcCraftsman, scholar: npcScholar }

export function getCustomerSprite(customer: CustomerData | null): string {
  if (!customer)
    return npcFarmer

  if (customer.campaign)
    return CAMPAIGN_SPRITES[customer.campaign.portrait]

  if (CUSTOMER_SPRITES[customer.id])
    return CUSTOMER_SPRITES[customer.id]

  return customer.kind === 'special' ? npcMonk : npcFarmer
}
