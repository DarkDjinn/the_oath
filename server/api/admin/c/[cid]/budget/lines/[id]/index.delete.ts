import { deleteBudgetLine } from '../../../../../../../core/budget'

export default apiHandler((event) => {
  const campaign = requireCampaign(event)
  deleteBudgetLine(useDb(), campaign.id, getRouterParam(event, 'id'))
  return budgetView(campaign)
})
