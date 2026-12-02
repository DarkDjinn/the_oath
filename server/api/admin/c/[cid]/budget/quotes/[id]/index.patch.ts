import { updateBudgetQuote } from '../../../../../../../core/budget'

export default apiHandler(async (event) => {
  const campaign = requireCampaign(event)
  updateBudgetQuote(useDb(), campaign.id, getRouterParam(event, 'id'), await readBody(event))
  return budgetView(campaign)
})
