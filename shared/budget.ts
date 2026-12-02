/**
 * A campaign's private budget: what the couple expects to receive and to spend.
 * The sums live here, shared by the server and the page, so both always show the same numbers.
 * Money is whole units of the currency (shekels).
 */
export const BUDGET_LIMITS = { name: 80, note: 300, money: 100_000_000, guests: 5000, lines: 300, quotes: 30, effects: 30 } as const

export type BudgetKind = 'expense' | 'income'

/** One supplier's offer for an expense: a fixed fee plus a price for each guest. */
export interface BudgetQuote {
  id: number
  name: string
  note: string
  fee: number
  perGuest: number
  chosen: boolean
  /** Other lines that cost something else with this supplier: 0 when the line is no longer needed. */
  effects: QuoteEffect[]
}
export interface QuoteEffect {
  lineId: number
  amount: number
}

export interface BudgetLine {
  id: number
  kind: BudgetKind
  name: string
  note: string
  /** The supplier's original price, before any discount. Expenses only. */
  listPrice: number | null
  /** What the couple budgets or agreed. Empty until they know. A chosen quote takes its place. */
  amount: number | null
  paid: number
  /** The deal is signed. */
  closed: boolean
  quotes: BudgetQuote[]
}

export interface Budget {
  /** How many guests the couple plans for: their own estimate, not the replies so far. */
  guests: number
  /** The gift they expect from each guest, on average. */
  gift: number
  /** What they would add from their own pocket: gladly up to `ownLow`, at the very most `ownHigh`. */
  ownLow: number | null
  ownHigh: number | null
  lines: BudgetLine[]
  /** From the guest list, for reference beside the estimate. */
  invited: number
  confirmed: number
}

export const quoteTotal = (quote: Pick<BudgetQuote, 'fee' | 'perGuest'>, guests: number) => quote.fee + quote.perGuest * guests
export const chosenQuote = (line: Pick<BudgetLine, 'quotes'>) => line.quotes.find(q => q.chosen) ?? null
/** What one line counts for, and why. */
export interface LineCount {
  amount: number
  /** False while nobody knows what it will cost: no price, no chosen quote, nothing that sets it. */
  known: boolean
  /** The supplier chosen on another line that sets this one's cost. */
  changedBy: string | null
}
/**
 * What every line counts for: its own chosen quote at this guest count; else what a supplier chosen
 * on another line says it costs with them (the lowest, if several say so); else its own amount.
 */
export function countLines(budget: Pick<Budget, 'guests' | 'lines'>): Map<number, LineCount> {
  const changed = new Map<number, { amount: number, by: string }>()
  for (const line of budget.lines) {
    const quote = chosenQuote(line)
    for (const effect of quote?.effects ?? []) {
      const current = changed.get(effect.lineId)
      if (!current || effect.amount < current.amount) changed.set(effect.lineId, { amount: effect.amount, by: quote!.name })
    }
  }
  const counts = new Map<number, LineCount>()
  for (const line of budget.lines) {
    const quote = chosenQuote(line), change = changed.get(line.id)
    if (quote) counts.set(line.id, { amount: quoteTotal(quote, budget.guests), known: true, changedBy: null })
    else if (change) counts.set(line.id, { amount: change.amount, known: true, changedBy: change.by })
    else counts.set(line.id, { amount: line.amount ?? 0, known: line.amount !== null, changedBy: null })
  }
  return counts
}

export interface BudgetSummary {
  gifts: number
  otherIncome: number
  moneyIn: number
  moneyOut: number
  /** What is left after the wedding: negative when it costs more than it brings in. */
  balance: number
  paid: number
  toPay: number
  /** Original prices against what those same lines cost now. */
  saved: number
}

export function summarise(budget: Pick<Budget, 'guests' | 'gift' | 'lines'>): BudgetSummary {
  const s: BudgetSummary = { gifts: budget.guests * budget.gift, otherIncome: 0, moneyIn: 0, moneyOut: 0, balance: 0, paid: 0, toPay: 0, saved: 0 }
  const counts = countLines(budget)
  for (const line of budget.lines) {
    const { amount, known } = counts.get(line.id)!
    if (line.kind === 'income') {
      s.otherIncome += amount
      continue
    }
    s.moneyOut += amount
    s.paid += line.paid
    s.toPay += Math.max(0, amount - line.paid)
    if (line.listPrice !== null && known) s.saved += line.listPrice - amount
  }
  s.moneyIn = s.gifts + s.otherIncome
  s.balance = s.moneyIn - s.moneyOut
  return s
}

/** The balance if this quote were the chosen one for its line (`null`: none chosen). */
export function balanceWith(budget: Pick<Budget, 'guests' | 'gift' | 'lines'>, lineId: number, quoteId: number | null): number {
  const lines = budget.lines.map(line => line.id !== lineId ? line : { ...line, quotes: line.quotes.map(q => ({ ...q, chosen: q.id === quoteId })) })
  return summarise({ ...budget, lines }).balance
}

/**
 * How a balance sits against what the couple is willing to add themselves:
 * `covered` (nothing to add), `easy` (within what they add gladly), `stretch` (within their limit),
 * `over` (beyond it), or `short` when they have set no limit to judge by.
 */
export type Standing = 'covered' | 'easy' | 'stretch' | 'over' | 'short'
export function standing(balance: number, limits: Pick<Budget, 'ownLow' | 'ownHigh'>): Standing {
  if (balance >= 0) return 'covered'
  const add = -balance
  if (limits.ownLow !== null && add <= limits.ownLow) return 'easy'
  if (limits.ownHigh !== null) return add <= limits.ownHigh ? (limits.ownLow === null ? 'easy' : 'stretch') : 'over'
  return limits.ownLow !== null ? 'over' : 'short'
}

/** The most the wedding can cost: everything coming in, plus the most the couple would add themselves. */
export function mostToSpend(summary: Pick<BudgetSummary, 'moneyIn'>, limits: Pick<Budget, 'ownHigh'>): number | null {
  return limits.ownHigh === null ? null : summary.moneyIn + limits.ownHigh
}

/** "₪1,795", "−₪18,705". */
export function formatMoney(value: number): string {
  return `${value < 0 ? '−' : ''}₪${Math.abs(Math.round(value)).toLocaleString('en-US')}`
}
