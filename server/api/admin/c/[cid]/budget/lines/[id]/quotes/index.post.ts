import { createBudgetQuote } from '../../../../../../../../core/budget'

export default apiHandler(async (event) => {
  const campaign = requireCampaign(event)
  createBudgetQuote(useDb(), campaign.id, getRouterParam(event, 'id'), await readBody(event))
  setResponseStatus(event, 201)
  return budgetView(campaign)
})
