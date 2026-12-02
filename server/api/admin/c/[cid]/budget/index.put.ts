import { setBudgetSettings } from '../../../../../core/budget'

export default apiHandler(async (event) => {
  const campaign = requireCampaign(event)
  setBudgetSettings(useDb(), campaign.id, await readBody(event), guestListCounts(campaign.id).invited)
  return budgetView(campaign)
})
