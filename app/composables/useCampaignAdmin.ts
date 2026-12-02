import type { InjectionKey, Ref } from 'vue'
import type { AdminCampaign } from '#shared/campaign'

export interface CampaignAdminContext {
  campaign: Ref<AdminCampaign>
  /** Base path of this campaign's admin API, e.g. `/api/admin/c/3`. */
  api: string
  isOwner: boolean
  /** Replace the campaign after a save, so every tab sees the new values. */
  update: (next: AdminCampaign) => void
}
export const campaignAdminKey: InjectionKey<CampaignAdminContext> = Symbol('campaign-admin')

/** The campaign being managed, provided by pages/admin/c/[cid].vue to its tabs. */
export function useCampaignAdmin(): CampaignAdminContext {
  const context = inject(campaignAdminKey)
  if (!context) throw new Error('useCampaignAdmin() must be used inside a campaign admin page.')
  return context
}

/** Display name for a campaign: the names in the admin's own language if present, else the other, else its address. */
export function campaignName(c: Pick<AdminCampaign, 'content' | 'slug'>, lang: 'en' | 'he' = currentAdminLang()): string {
  const en = c.content.couple.en, he = c.content.couple.he
  const inHebrew = he.first && he.second ? `${he.first} ו${he.second}` : ''
  if (inHebrew && lang === 'he') return inHebrew
  if (en.first && en.second) return `${en.first} & ${en.second}`
  if (inHebrew) return inHebrew
  const ru = c.content.couple.ru
  if (ru?.first && ru.second) return `${ru.first} и ${ru.second}`
  return c.slug
}
