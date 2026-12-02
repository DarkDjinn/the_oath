import { deleteBudgetQuote } from '../../../../../../../core/budget'

export default apiHandler((event) => {
  const campaign = requireCampaign(event)
  deleteBudgetQuote(useDb(), campaign.id, getRouterParam(event, 'id'))
  return budgetView(campaign)
})
