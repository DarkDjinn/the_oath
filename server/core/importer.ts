import type { ImportPreview, ImportRow } from '../../shared/types'
import { isLanguage, LIMITS, MAX_EXTRA_GUESTS } from '../../shared/types'
import { normalisePhone } from './phone'
import { parseCsv } from './csv'
import type { DB } from './db'
import { ValidationError } from './errors'
import { cleanText, createInvitation, listInvitations, type InvitationRow } from './invitations'

export const IMPORT_MAX_ROWS = 2000
export const IMPORT_TEMPLATE_HEADER = ['name', 'phone', 'plus_one_allowed', 'language']

const NAME_HEADERS = ['name', 'guest_name', 'guest', 'שם', 'имя']
const GUESTS_HEADERS = ['plus_one_allowed', 'guests_allowed', 'plus_one']
const PHONE_HEADERS = ['phone', 'mobile', 'whatsapp', 'טלפון', 'נייד', 'телефон']
const LANGUAGE_HEADERS = ['language', 'lang', 'שפה', 'язык']
const TRUE = new Set(['true', '1', 'yes', 'y', 'כן'])
const FALSE = new Set(['false', 'no', 'n', 'לא'])

const normaliseHeader = (h: string) => cleanText(h).toLowerCase().replace(/[\s-]+/g, '_')
/** Names are compared loosely for duplicate *warnings* only. They are never treated as identifiers. */
const nameKey = (name: string) => name.toLowerCase().replace(/\s+/g, ' ')

/**
 * Parse and validate a CSV without touching the database.
 * One CSV row is one invitation. Row numbers are spreadsheet rows (the header is row 1).
 */
export function buildPreview(csv: string, existingNames: string[]): ImportPreview {
  const preview: ImportPreview = { rows: [], fileErrors: [], totals: { rows: 0, valid: 0, withGuestsAllowed: 0, errors: 0, warnings: 0 } }
  const table = parseCsv(csv)
  const header = (table[0] ?? []).map(normaliseHeader)
  const nameCol = header.findIndex(h => NAME_HEADERS.includes(h))
  const guestsCol = header.findIndex(h => GUESTS_HEADERS.includes(h))
  const langCol = header.findIndex(h => LANGUAGE_HEADERS.includes(h))
  const phoneCol = header.findIndex(h => PHONE_HEADERS.includes(h))

  if (!table.length) preview.fileErrors.push('The file is empty.')
  else if (nameCol === -1) preview.fileErrors.push('The first row must hold the column names, and one of them must be "name". Download the template to see how.')
  if (table.length - 1 > IMPORT_MAX_ROWS) preview.fileErrors.push(`The file has more than ${IMPORT_MAX_ROWS} rows.`)
  if (preview.fileErrors.length) return preview

  const existing = new Set(existingNames.map(nameKey))
  const firstSeen = new Map<string, number>()

  table.slice(1).forEach((cells, index) => {
    const rowNumber = index + 2
    if (cells.every(c => cleanText(c) === '')) return // blank spreadsheet line

    const row: ImportRow = { row: rowNumber, name: cleanText(cells[nameCol]), guestsAllowed: false, guestLimit: null, phone: '', language: 'he', errors: [], warnings: [] }

    if (!row.name) row.errors.push('The name is empty.')
    else if (row.name.length > LIMITS.name) row.errors.push(`The name is longer than ${LIMITS.name} characters.`)

    const guests = cleanText(cells[guestsCol]).toLowerCase()
    // Guests are allowed unless the file says otherwise: blank or true follows the campaign's limit,
    // a number is that invitee's own limit (0 for none), and false means none.
    if (guests === '' || (TRUE.has(guests) && guests !== '1')) row.guestsAllowed = true
    else if (/^\d+$/.test(guests)) {
      const n = Number(guests)
      if (n > MAX_EXTRA_GUESTS) row.errors.push(`The plus_one_allowed column can be at most ${MAX_EXTRA_GUESTS}, but this row says ${n}.`)
      else if (n > 0) { row.guestsAllowed = true; row.guestLimit = n }
    }
    else if (!FALSE.has(guests)) row.errors.push(`The plus_one_allowed column must be a number, true or false, but this row says "${cleanText(cells[guestsCol])}".`)

    const lang = cleanText(cells[langCol]).toLowerCase()
    if (isLanguage(lang)) row.language = lang
    else if (lang !== '') row.errors.push(`The language column must be he, en or ru, but this row says "${cleanText(cells[langCol])}".`)

    try { row.phone = normalisePhone(cleanText(cells[phoneCol])) }
    catch (e) { row.errors.push((e as Error).message) }

    if (row.name) {
      const key = nameKey(row.name)
      const earlier = firstSeen.get(key)
      if (earlier) row.warnings.push(`Same name as row ${earlier}. Both will be added as separate guests unless you untick one.`)
      else firstSeen.set(key, rowNumber)
      if (existing.has(key)) row.warnings.push('You already have a guest with this name. Adding this row makes a second, separate guest.')
    }
    preview.rows.push(row)
  })

  if (!preview.rows.length) preview.fileErrors.push('The file has the column names but no guests under them.')
  for (const row of preview.rows) {
    if (row.errors.length) preview.totals.errors++
    else {
      preview.totals.valid++
      if (row.guestsAllowed) preview.totals.withGuestsAllowed++
    }
    if (row.warnings.length) preview.totals.warnings++
  }
  preview.totals.rows = preview.rows.length
  return preview
}

/**
 * Import-only: every included row becomes a new invitation in this campaign. Existing invitations
 * and their RSVPs are never modified. The whole file is validated first and
 * inserted in one transaction, so an import either fully happens or not at all.
 */
export function commitImport(db: DB, secret: string, campaignId: number, csv: string, excludedRows: number[] = []): InvitationRow[] {
  const preview = buildPreview(csv, listInvitations(db, campaignId).map(r => r.guest_name))
  if (preview.fileErrors.length) throw new ValidationError('import_invalid', preview.fileErrors[0]!)
  const excluded = new Set(excludedRows)
  const included = preview.rows.filter(r => !excluded.has(r.row))
  const bad = included.filter(r => r.errors.length)
  if (bad.length) {
    throw new ValidationError('import_invalid', `Row ${bad[0]!.row}: ${bad[0]!.errors[0]} Fix or untick ${bad.length === 1 ? 'this row' : `the ${bad.length} rows with errors`} and try again.`)
  }
  if (!included.length) throw new ValidationError('import_empty', 'No rows are selected for import.')
  return db.transaction(() =>
    included.map(r => createInvitation(db, secret, campaignId, { guestName: r.name, guestsAllowed: r.guestsAllowed, guestLimit: r.guestLimit, language: r.language, phone: r.phone })),
  )()
}
