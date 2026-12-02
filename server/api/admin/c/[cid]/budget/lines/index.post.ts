import { createBudgetLine } from '../../../../../../core/budget'

export default apiHandler(async (event) => {
  const campaign = requireCampaign(event)
  createBudgetLine(useDb(), campaign.id, await readBody(event))
  setResponseStatus(event, 201)
  return budgetView(campaign)
})
