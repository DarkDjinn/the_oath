import { BUDGET_LIMITS, type Budget, type BudgetKind, type BudgetLine, type BudgetQuote, type QuoteEffect } from '../../shared/budget'
import type { DB } from './db'
import { NotFoundError, ValidationError } from './errors'

interface LineRow { id: number, campaign_id: number, kind: BudgetKind, name: string, note: string, list_price: number | null, amount: number | null, paid: number, closed: number }
interface QuoteRow { id: number, campaign_id: number, line_id: number, name: string, note: string, fee: number, per_guest: number, chosen: number }

const now = () => new Date().toISOString()
const has = (input: object, key: string) => Object.prototype.hasOwnProperty.call(input, key)
const asObject = (input: unknown): Record<string, unknown> => (input && typeof input === 'object' && !Array.isArray(input) ? input as Record<string, unknown> : {})

function text(value: unknown, field: string, max: number, required: boolean): string {
  const s = typeof value === 'string' ? value.trim() : ''
  if (required && !s) throw new ValidationError('invalid_budget', `Enter a ${field}.`)
  if (s.length > max) throw new ValidationError('invalid_budget', `The ${field} can be at most ${max} characters.`)
  return s
}
/** A whole, non-negative number up to `max`. Empty is allowed only where the caller says so. */
function whole(value: unknown, field: string, max: number, emptyAs?: null): number | null {
  if (value === null || value === undefined || value === '') {
    if (emptyAs === null) return null
    throw new ValidationError('invalid_budget', `Enter the ${field}.`)
  }
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > max) {
    throw new ValidationError('invalid_budget', `The ${field} must be a whole number from 0 to ${max.toLocaleString('en-US')}.`)
  }
  return value
}
const money = (value: unknown, field: string) => whole(value, field, BUDGET_LIMITS.money) as number
const optionalMoney = (value: unknown, field: string) => whole(value, field, BUDGET_LIMITS.money, null)

function id(value: unknown, what: string): number {
  const n = Number(value)
  if (!Number.isInteger(n) || n < 1) throw new NotFoundError(`${what} not found.`)
  return n
}
/** A line of this campaign, or nothing: another campaign's line looks exactly like one that does not exist. */
function lineOf(db: DB, campaignId: number, lineId: unknown): LineRow {
  const row = db.prepare('SELECT * FROM budget_lines WHERE id = ? AND campaign_id = ?').get(id(lineId, 'Budget line'), campaignId) as LineRow | undefined
  if (!row) throw new NotFoundError('Budget line not found.')
  return row
}
function quoteOf(db: DB, campaignId: number, quoteId: unknown): QuoteRow {
  const row = db.prepare('SELECT * FROM budget_quotes WHERE id = ? AND campaign_id = ?').get(id(quoteId, 'Quote'), campaignId) as QuoteRow | undefined
  if (!row) throw new NotFoundError('Quote not found.')
  return row
}

interface SettingsRow { guests: number, gift: number, own_low: number | null, own_high: number | null }
/** The table also has a `ceiling` column, no longer used: the most to spend follows from the income and `own_high`. */
const settingsOf = (db: DB, campaignId: number) => db.prepare('SELECT guests, gift, own_low, own_high FROM budget_settings WHERE campaign_id = ?').get(campaignId) as SettingsRow | undefined

interface EffectRow { quote_id: number, line_id: number, amount: number }
const toQuote = (row: QuoteRow, effects: EffectRow[]): BudgetQuote => ({
  id: row.id, name: row.name, note: row.note, fee: row.fee, perGuest: row.per_guest, chosen: row.chosen === 1,
  effects: effects.filter(e => e.quote_id === row.id).map(e => ({ lineId: e.line_id, amount: e.amount })),
})

/**
 * The other lines a quote changes, as sent. Each must be an expense of the same campaign, other than
 * the quote's own line, and named once.
 */
function readEffects(db: DB, campaignId: number, ownLineId: number, value: unknown): QuoteEffect[] {
  if (!Array.isArray(value)) throw new ValidationError('invalid_budget', 'The costs this supplier changes must be a list.')
  if (value.length > BUDGET_LIMITS.effects) throw new ValidationError('invalid_budget', `A quote can change at most ${BUDGET_LIMITS.effects} other costs.`)
  const seen = new Set<number>()
  return value.map((item) => {
    const entry = asObject(item)
    const line = lineOf(db, campaignId, entry.lineId)
    if (line.kind !== 'expense' || line.id === ownLineId) throw new ValidationError('invalid_budget', 'A supplier can only change the cost of other expenses.')
    if (seen.has(line.id)) throw new ValidationError('invalid_budget', `${line.name} is listed twice.`)
    seen.add(line.id)
    return { lineId: line.id, amount: money(entry.amount, `cost of ${line.name} with this supplier`) }
  })
}
function saveEffects(db: DB, campaignId: number, quoteId: number, effects: QuoteEffect[]): void {
  db.prepare('DELETE FROM budget_quote_effects WHERE quote_id = ?').run(quoteId)
  const add = db.prepare('INSERT INTO budget_quote_effects (quote_id, line_id, campaign_id, amount) VALUES (?, ?, ?, ?)')
  for (const effect of effects) add.run(quoteId, effect.lineId, campaignId, effect.amount)
}

/** The whole budget. `guestList` comes from the invitations, to show beside the couple's own estimate. */
export function getBudget(db: DB, campaignId: number, guestList: { invited: number, confirmed: number }): Budget {
  const settings = settingsOf(db, campaignId)
  const quotes = db.prepare('SELECT * FROM budget_quotes WHERE campaign_id = ? ORDER BY id').all(campaignId) as QuoteRow[]
  const effects = db.prepare('SELECT quote_id, line_id, amount FROM budget_quote_effects WHERE campaign_id = ? ORDER BY line_id').all(campaignId) as EffectRow[]
  const lines = (db.prepare('SELECT * FROM budget_lines WHERE campaign_id = ? ORDER BY id').all(campaignId) as LineRow[]).map((row): BudgetLine => ({
    id: row.id, kind: row.kind, name: row.name, note: row.note, listPrice: row.list_price, amount: row.amount, paid: row.paid, closed: row.closed === 1,
    quotes: quotes.filter(q => q.line_id === row.id).map(q => toQuote(q, effects)),
  }))
  // Until the couple sets an estimate, plan for everyone invited.
  return { guests: settings?.guests ?? guestList.invited, gift: settings?.gift ?? 0, ownLow: settings?.own_low ?? null, ownHigh: settings?.own_high ?? null, lines, ...guestList }
}

/** The guest estimate, the expected gift and the couple's own limits. Any of them may be sent alone. */
export function setBudgetSettings(db: DB, campaignId: number, input: unknown, invited: number): void {
  const body = asObject(input)
  const current = settingsOf(db, campaignId)
  const guests = has(body, 'guests') ? whole(body.guests, 'number of guests', BUDGET_LIMITS.guests) as number : current?.guests ?? invited
  const gift = has(body, 'gift') ? money(body.gift, 'average gift') : current?.gift ?? 0
  const ownLow = has(body, 'ownLow') ? optionalMoney(body.ownLow, 'amount you would add gladly') : current?.own_low ?? null
  const ownHigh = has(body, 'ownHigh') ? optionalMoney(body.ownHigh, 'most you would add') : current?.own_high ?? null
  if (ownLow !== null && ownHigh !== null && ownLow > ownHigh) throw new ValidationError('invalid_budget', 'The most you would add cannot be less than what you would add gladly.')
  db.prepare(`INSERT INTO budget_settings (campaign_id, guests, gift, own_low, own_high, updated_at) VALUES (?, ?, ?, ?, ?, ?)
              ON CONFLICT (campaign_id) DO UPDATE SET guests = excluded.guests, gift = excluded.gift,
                own_low = excluded.own_low, own_high = excluded.own_high, updated_at = excluded.updated_at`).run(campaignId, guests, gift, ownLow, ownHigh, now())
}

function lineFields(body: Record<string, unknown>, current: LineRow | null) {
  const kind: BudgetKind = current ? current.kind : body.kind === 'income' ? 'income' : 'expense'
  const pick = <T>(key: string, read: (value: unknown) => T, fallback: T): T => (has(body, key) ? read(body[key]) : fallback)
  const fields = {
    kind,
    name: text(has(body, 'name') ? body.name : current?.name, 'name', BUDGET_LIMITS.name, true),
    note: pick('note', v => text(v, 'note', BUDGET_LIMITS.note, false), current?.note ?? ''),
    list_price: pick('listPrice', v => optionalMoney(v, 'original price'), current?.list_price ?? null),
    amount: pick('amount', v => optionalMoney(v, 'amount'), current?.amount ?? null),
    paid: pick('paid', v => optionalMoney(v, 'amount paid') ?? 0, current?.paid ?? 0),
    closed: pick('closed', v => (v === true ? 1 : 0), current?.closed ?? 0),
  }
  // Income has no supplier: nothing to discount, pay or sign.
  return kind === 'income' ? { ...fields, list_price: null, paid: 0, closed: 0 } : fields
}

export function createBudgetLine(db: DB, campaignId: number, input: unknown): number {
  const count = (db.prepare('SELECT count(*) AS n FROM budget_lines WHERE campaign_id = ?').get(campaignId) as { n: number }).n
  if (count >= BUDGET_LIMITS.lines) throw new ValidationError('invalid_budget', `A budget can have at most ${BUDGET_LIMITS.lines} lines.`)
  const f = lineFields(asObject(input), null), at = now()
  return Number(db.prepare('INSERT INTO budget_lines (campaign_id, kind, name, note, list_price, amount, paid, closed, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(campaignId, f.kind, f.name, f.note, f.list_price, f.amount, f.paid, f.closed, at, at).lastInsertRowid)
}

export function updateBudgetLine(db: DB, campaignId: number, lineId: unknown, input: unknown): void {
  const row = lineOf(db, campaignId, lineId)
  const f = lineFields(asObject(input), row)
  db.prepare('UPDATE budget_lines SET name = ?, note = ?, list_price = ?, amount = ?, paid = ?, closed = ?, updated_at = ? WHERE id = ?')
    .run(f.name, f.note, f.list_price, f.amount, f.paid, f.closed, now(), row.id)
}

export function deleteBudgetLine(db: DB, campaignId: number, lineId: unknown): void {
  const row = lineOf(db, campaignId, lineId)
  db.transaction(() => {
    // Its own quotes go, with what they changed elsewhere, and so does what other quotes said about this line.
    db.prepare('DELETE FROM budget_quote_effects WHERE line_id = ? OR quote_id IN (SELECT id FROM budget_quotes WHERE line_id = ?)').run(row.id, row.id)
    db.prepare('DELETE FROM budget_quotes WHERE line_id = ?').run(row.id)
    db.prepare('DELETE FROM budget_lines WHERE id = ?').run(row.id)
  })()
}

function quoteFields(body: Record<string, unknown>, current: QuoteRow | null) {
  const pick = <T>(key: string, read: (value: unknown) => T, fallback: T): T => (has(body, key) ? read(body[key]) : fallback)
  return {
    name: text(has(body, 'name') ? body.name : current?.name, 'supplier name', BUDGET_LIMITS.name, true),
    note: pick('note', v => text(v, 'note', BUDGET_LIMITS.note, false), current?.note ?? ''),
    fee: pick('fee', v => optionalMoney(v, 'fixed price') ?? 0, current?.fee ?? 0),
    per_guest: pick('perGuest', v => optionalMoney(v, 'price per guest') ?? 0, current?.per_guest ?? 0),
    chosen: pick('chosen', v => (v === true ? 1 : 0), current?.chosen ?? 0),
  }
}
/** A line counts one quote at most, so choosing one lets go of the others. */
function chooseOnly(db: DB, lineId: number, quoteId: number): void {
  db.prepare('UPDATE budget_quotes SET chosen = 0 WHERE line_id = ? AND id <> ?').run(lineId, quoteId)
}

export function createBudgetQuote(db: DB, campaignId: number, lineId: unknown, input: unknown): number {
  const line = lineOf(db, campaignId, lineId)
  if (line.kind !== 'expense') throw new ValidationError('invalid_budget', 'Only an expense can have quotes.')
  const count = (db.prepare('SELECT count(*) AS n FROM budget_quotes WHERE line_id = ?').get(line.id) as { n: number }).n
  if (count >= BUDGET_LIMITS.quotes) throw new ValidationError('invalid_budget', `A line can have at most ${BUDGET_LIMITS.quotes} quotes.`)
  const body = asObject(input)
  const f = quoteFields(body, null), at = now()
  const effects = has(body, 'effects') ? readEffects(db, campaignId, line.id, body.effects) : []
  return db.transaction(() => {
    const quoteId = Number(db.prepare('INSERT INTO budget_quotes (campaign_id, line_id, name, note, fee, per_guest, chosen, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(campaignId, line.id, f.name, f.note, f.fee, f.per_guest, f.chosen, at, at).lastInsertRowid)
    if (f.chosen) chooseOnly(db, line.id, quoteId)
    saveEffects(db, campaignId, quoteId, effects)
    return quoteId
  })()
}

export function updateBudgetQuote(db: DB, campaignId: number, quoteId: unknown, input: unknown): void {
  const row = quoteOf(db, campaignId, quoteId)
  const body = asObject(input)
  const f = quoteFields(body, row)
  const effects = has(body, 'effects') ? readEffects(db, campaignId, row.line_id, body.effects) : null
  db.transaction(() => {
    db.prepare('UPDATE budget_quotes SET name = ?, note = ?, fee = ?, per_guest = ?, chosen = ?, updated_at = ? WHERE id = ?').run(f.name, f.note, f.fee, f.per_guest, f.chosen, now(), row.id)
    if (f.chosen) chooseOnly(db, row.line_id, row.id)
    if (effects) saveEffects(db, campaignId, row.id, effects)
  })()
}

export function deleteBudgetQuote(db: DB, campaignId: number, quoteId: unknown): void {
  const row = quoteOf(db, campaignId, quoteId)
  db.transaction(() => {
    db.prepare('DELETE FROM budget_quote_effects WHERE quote_id = ?').run(row.id)
    db.prepare('DELETE FROM budget_quotes WHERE id = ?').run(row.id)
  })()
}

/** Everything a campaign's budget holds, for when the campaign is deleted. */
export function deleteBudget(db: DB, campaignId: number): void {
  db.prepare('DELETE FROM budget_quote_effects WHERE campaign_id = ?').run(campaignId)
  db.prepare('DELETE FROM budget_quotes WHERE campaign_id = ?').run(campaignId)
  db.prepare('DELETE FROM budget_lines WHERE campaign_id = ?').run(campaignId)
  db.prepare('DELETE FROM budget_settings WHERE campaign_id = ?').run(campaignId)
}
