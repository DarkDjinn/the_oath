import { updateBudgetLine } from '../../../../../../../core/budget'

export default apiHandler(async (event) => {
  const campaign = requireCampaign(event)
  updateBudgetLine(useDb(), campaign.id, getRouterParam(event, 'id'), await readBody(event))
  return budgetView(campaign)
})
