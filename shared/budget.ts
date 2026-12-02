/**
 * A campaign's private budget: what the couple expects to receive and to spend.
 * The sums live here, shared by the server and the page, so both always show the same numbers.
 * Money is whole units of the currency (shekels).
 */
export const BUDGET_LIMITS = { name: 80, note: 300, money: 100_000_000, guests: 5000, lines: 300, quotes: 30 } as const

export type BudgetKind = 'expense' | 'income'

/** One supplier's offer for an expense: a fixed fee plus a price for each guest. */
export interface BudgetQuote {
  id: number
  name: string
  note: string
  fee: number
  perGuest: number
  chosen: boolean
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
/** What a line counts for: its chosen quote at this guest count, else its own amount. */
export function lineAmount(line: Pick<BudgetLine, 'quotes' | 'amount'>, guests: number): number {
  const quote = chosenQuote(line)
  return quote ? quoteTotal(quote, guests) : line.amount ?? 0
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
  for (const line of budget.lines) {
    const amount = lineAmount(line, budget.guests)
    if (line.kind === 'income') {
      s.otherIncome += amount
      continue
    }
    s.moneyOut += amount
    s.paid += line.paid
    s.toPay += Math.max(0, amount - line.paid)
    if (line.listPrice !== null && (line.amount !== null || chosenQuote(line))) s.saved += line.listPrice - amount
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
