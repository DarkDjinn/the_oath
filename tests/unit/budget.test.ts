import { describe, expect, it } from 'vitest'
import { createBudgetLine, createBudgetQuote, deleteBudgetLine, deleteBudgetQuote, getBudget, setBudgetSettings, updateBudgetLine, updateBudgetQuote } from '../../server/core/budget'
import { createCampaign, deleteCampaign } from '../../server/core/campaigns'
import { balanceWith, formatMoney, mostToSpend, standing, summarise } from '../../shared/budget'
import { freshDb } from './helpers'

const LIST = { invited: 40, confirmed: 3 }
const read = (db: ReturnType<typeof freshDb>, campaignId = 1) => getBudget(db, campaignId, LIST)

describe('the budget', () => {
  it('starts empty and plans for everyone invited until the couple sets an estimate', () => {
    const db = freshDb()
    expect(read(db)).toEqual({ guests: 40, gift: 0, ownLow: null, ownHigh: null, lines: [], invited: 40, confirmed: 3 })
    setBudgetSettings(db, 1, { gift: 300 }, 40)
    setBudgetSettings(db, 1, { guests: 50 }, 40)
    expect(read(db)).toMatchObject({ guests: 50, gift: 300 })
  })

  it('adds up gifts, other income, expenses and what is still to pay', () => {
    const db = freshDb()
    setBudgetSettings(db, 1, { guests: 50, gift: 300 }, 40)
    createBudgetLine(db, 1, { kind: 'income', name: 'Family', amount: 10_000 })
    createBudgetLine(db, 1, { name: 'Music', listPrice: 8000, amount: 6000, paid: 1000, closed: true })
    createBudgetLine(db, 1, { name: 'Rings', listPrice: 3000 }) // no amount yet: counts for nothing, saves nothing
    createBudgetLine(db, 1, { name: 'Flowers', listPrice: 500, amount: 900 }) // dearer than its original price
    expect(summarise(read(db))).toEqual({ gifts: 15_000, otherIncome: 10_000, moneyIn: 25_000, moneyOut: 6900, balance: 18_100, paid: 1000, toPay: 5900, saved: 1600 })
  })

  it('a chosen quote stands in for the line, at the planned number of guests, and only one is chosen', () => {
    const db = freshDb()
    setBudgetSettings(db, 1, { guests: 50, gift: 300 }, 40)
    const venue = createBudgetLine(db, 1, { name: 'Venue', amount: 1000 })
    const garden = createBudgetQuote(db, 1, venue, { name: 'Garden', fee: 5000, perGuest: 100, chosen: true })
    const loft = createBudgetQuote(db, 1, venue, { name: 'Loft', fee: 2000, perGuest: 80 })
    expect(summarise(read(db)).moneyOut).toBe(10_000)
    expect(balanceWith(read(db), venue, loft)).toBe(15_000 - 6000)
    expect(balanceWith(read(db), venue, null)).toBe(15_000 - 1000)

    updateBudgetQuote(db, 1, loft, { chosen: true })
    expect(read(db).lines[0]!.quotes.map(q => q.chosen)).toEqual([false, true])
    setBudgetSettings(db, 1, { guests: 100 }, 40)
    expect(summarise(read(db)).moneyOut).toBe(10_000)
    updateBudgetQuote(db, 1, loft, { chosen: false })
    expect(summarise(read(db)).moneyOut).toBe(1000)
    deleteBudgetQuote(db, 1, garden)
    expect(read(db).lines[0]!.quotes.map(q => q.name)).toEqual(['Loft'])
  })

  it('an edit changes only what was sent, and an amount can be cleared', () => {
    const db = freshDb()
    const id = createBudgetLine(db, 1, { name: 'Music', note: 'Band', listPrice: 8000, amount: 6000, paid: 1000 })
    updateBudgetLine(db, 1, id, { paid: 2500 })
    expect(read(db).lines[0]).toMatchObject({ name: 'Music', note: 'Band', listPrice: 8000, amount: 6000, paid: 2500, closed: false })
    updateBudgetLine(db, 1, id, { amount: null, closed: true })
    expect(read(db).lines[0]).toMatchObject({ amount: null, closed: true, paid: 2500 })
  })

  it('refuses bad values with a clear message and no change', () => {
    const db = freshDb()
    for (const body of [{}, { name: '  ' }, { name: 'x'.repeat(81) }, { name: 'A', amount: -1 }, { name: 'A', amount: 1.5 }, { name: 'A', amount: '100' }, { name: 'A', paid: 1e12 }]) {
      expect(() => createBudgetLine(db, 1, body)).toThrow(/Enter|at most|whole number/)
    }
    expect(() => setBudgetSettings(db, 1, { guests: -1 }, 0)).toThrow(/whole number/)
    expect(() => setBudgetSettings(db, 1, { guests: null }, 0)).toThrow(/Enter/)
    const income = createBudgetLine(db, 1, { kind: 'income', name: 'Family', amount: 5, paid: 3, closed: true, listPrice: 9 })
    expect(read(db).lines).toEqual([{ id: income, kind: 'income', name: 'Family', note: '', listPrice: null, amount: 5, paid: 0, closed: false, quotes: [] }])
    expect(() => createBudgetQuote(db, 1, income, { name: 'Q' })).toThrow(/Only an expense/)
  })

  it('one campaign cannot reach another campaign\'s lines or quotes', () => {
    const db = freshDb()
    const other = createCampaign(db, { slug: 'dana-and-omer' }).id
    const line = createBudgetLine(db, 1, { name: 'Venue', amount: 1000 })
    const quote = createBudgetQuote(db, 1, line, { name: 'Garden', fee: 10 })
    expect(() => updateBudgetLine(db, other, line, { name: 'Taken' })).toThrow('Budget line not found.')
    expect(() => deleteBudgetLine(db, other, line)).toThrow('Budget line not found.')
    expect(() => createBudgetQuote(db, other, line, { name: 'Mine' })).toThrow('Budget line not found.')
    expect(() => updateBudgetQuote(db, other, quote, { chosen: true })).toThrow('Quote not found.')
    expect(() => deleteBudgetQuote(db, other, quote)).toThrow('Quote not found.')
    expect(() => updateBudgetLine(db, 1, 'abc', {})).toThrow('Budget line not found.')
    expect(read(db, other).lines).toEqual([])
    expect(read(db).lines[0]).toMatchObject({ name: 'Venue', quotes: [{ name: 'Garden', chosen: false }] })
  })

  it('deleting a line removes its quotes, and deleting a campaign removes its budget only', () => {
    const db = freshDb()
    const other = createCampaign(db, { slug: 'dana-and-omer' }).id
    setBudgetSettings(db, other, { guests: 10, gift: 5 }, 0)
    const theirs = createBudgetLine(db, other, { name: 'Venue' })
    createBudgetQuote(db, other, theirs, { name: 'Garden' })
    const mine = createBudgetLine(db, 1, { name: 'Venue' })
    createBudgetQuote(db, 1, mine, { name: 'Loft' })
    const gone = createBudgetLine(db, 1, { name: 'Music' })
    createBudgetQuote(db, 1, gone, { name: 'Band' })

    deleteBudgetLine(db, 1, gone)
    expect((db.prepare('SELECT count(*) AS n FROM budget_quotes WHERE line_id = ?').get(gone) as { n: number }).n).toBe(0)
    deleteCampaign(db, other)
    for (const table of ['budget_settings', 'budget_lines', 'budget_quotes']) {
      expect((db.prepare(`SELECT count(*) AS n FROM ${table} WHERE campaign_id = ?`).get(other) as { n: number }).n).toBe(0)
    }
    expect(read(db).lines.map(l => l.quotes.length)).toEqual([1])
  })

  it('keeps the couple\'s own limits and judges a shortfall against them', () => {
    const db = freshDb()
    setBudgetSettings(db, 1, { ownLow: 1300, ownHigh: 3000 }, 40)
    setBudgetSettings(db, 1, { gift: 10 }, 40) // the limits stay when something else is saved
    expect(read(db)).toMatchObject({ guests: 40, gift: 10, ownLow: 1300, ownHigh: 3000 })
    const limits = read(db)
    expect([0, -1300, -1301, -3000, -3001].map(balance => standing(balance, limits))).toEqual(['covered', 'easy', 'stretch', 'stretch', 'over'])
    expect(standing(-5, { ownLow: null, ownHigh: null })).toBe('short')
    expect([standing(-5, { ownLow: null, ownHigh: 10 }), standing(-11, { ownLow: null, ownHigh: 10 }), standing(-11, { ownLow: 10, ownHigh: null })]).toEqual(['easy', 'over', 'over'])
    expect(() => setBudgetSettings(db, 1, { ownLow: 5000 }, 40)).toThrow(/cannot be less/)
    // The most to spend is what comes in plus the most they would add: 40 guests x 10, and 3000 of their own.
    expect(mostToSpend(summarise(limits), limits)).toBe(3400)
    setBudgetSettings(db, 1, { ownLow: null }, 40)
    expect(read(db)).toMatchObject({ ownLow: null, ownHigh: 3000 })
    setBudgetSettings(db, 1, { ownHigh: null }, 40)
    expect(mostToSpend(summarise(read(db)), read(db))).toBeNull()
  })

  it('writes money with a shekel sign and a real minus', () => {
    expect([formatMoney(1795), formatMoney(-18_705), formatMoney(0)]).toEqual(['₪1,795', '−₪18,705', '₪0'])
  })
})
