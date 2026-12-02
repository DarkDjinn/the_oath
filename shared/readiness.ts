import type { CampaignContent, CampaignStatus } from './campaign'
import { EVENT_TIMEZONE } from './campaign'
import { LANGUAGE_NAMES, type Language } from './types'

/**
 * What a couple should look at before the invitations go out. An invitation that has been sent
 * cannot be taken back, so these are the mistakes worth catching first.
 * `fix` items would embarrass (a missing venue); `check` items may be intended (no reply-by date).
 */
export interface SendCheck {
  id: string
  level: 'fix' | 'check'
  text: string
  /** The admin page where it is put right. */
  where: 'details' | 'settings' | 'guests'
}
export interface SendCheckInput {
  content: CampaignContent
  status: CampaignStatus
  /** Guests not yet sent their invitation, and how many of those have no phone number. */
  unsent: number
  unsentWithoutPhone: number
}

/** Text someone typed to try the page out and never replaced. */
const SAMPLE = /\b(example|sample|test|todo|tbd|lorem|venue name|xxx+)\b|לדוגמה|דוגמא|^(שם המקום|место|адрес)$/i
const names = (langs: Language[]) => langs.map(l => LANGUAGE_NAMES[l]).join(' and ')
function looksSample(url: string) {
  try { return SAMPLE.test(decodeURIComponent(url.replace(/\+/g, ' '))) }
  catch { return false }
}
/** Offered languages where the text is filled, and where it is empty. */
function split(langs: Language[], text: (l: Language) => string) {
  return { filled: langs.filter(l => text(l).trim()), empty: langs.filter(l => !text(l).trim()) }
}

export function sendChecks({ content: c, status, unsent, unsentWithoutPhone }: SendCheckInput, today = new Date()): SendCheck[] {
  const out: SendCheck[] = []
  const add = (id: string, level: SendCheck['level'], where: SendCheck['where'], text: string) => out.push({ id, level, where, text })
  const langs = c.languages

  if (status === 'draft') add('not_open', 'fix', 'settings', 'The invitation is not open to guests yet, so their links would not work.')
  if (status === 'archived') add('closed', 'fix', 'settings', 'The invitation is closed, so guests could not reply.')

  const noNames = langs.filter(l => !c.couple[l].first.trim() || !c.couple[l].second.trim())
  if (noNames.length) add('names', 'fix', 'details', `Your names are missing in ${names(noNames)}.`)

  const now = new Intl.DateTimeFormat('en-CA', { timeZone: EVENT_TIMEZONE }).format(today)
  if (!c.date) add('date', 'fix', 'details', 'The wedding date is not set.')
  else if (c.date < now) add('date_past', 'fix', 'details', 'The wedding date is in the past.')

  const noVenue = langs.filter(l => !c.venue[l].name.trim() || !c.venue[l].address.trim())
  const sampleVenue = langs.filter(l => !noVenue.includes(l) && (SAMPLE.test(c.venue[l].name) || SAMPLE.test(c.venue[l].address)))
  if (noVenue.length) add('venue', 'fix', 'details', `The venue name or address is missing in ${names(noVenue)}.`)
  if (sampleVenue.length) add('venue_sample', 'fix', 'details', `The venue still looks like sample text in ${names(sampleVenue)}: “${c.venue[sampleVenue[0]!].name}, ${c.venue[sampleVenue[0]!].address}”.`)
  if (!c.links.googleMaps && !c.links.waze) add('map', 'check', 'details', 'There is no Waze or Google Maps link, so guests get no directions button.')
  else if ([c.links.googleMaps, c.links.waze].some(looksSample)) add('map_sample', 'fix', 'details', 'A map link still points at a sample place, not your venue.')

  // Something said to guests in one language and not in another is usually an oversight.
  for (const [id, label, text] of [
    ['dress', 'dress code', (l: Language) => c.dressCode[l]],
    ['notes', 'note for guests', (l: Language) => c.notes[l]],
  ] as const) {
    const { filled, empty } = split(langs, text)
    if (filled.length && empty.length) add(`${id}_partial`, 'check', 'details', `The ${label} is written in ${names(filled)} but not in ${names(empty)}.`)
  }

  if (!c.rsvpBy) add('reply_by', 'check', 'settings', 'There is no reply-by date, so guests are not told when to answer by.')
  else if (c.date && c.rsvpBy > c.date) add('reply_by_late', 'fix', 'settings', 'The reply-by date is after the wedding.')
  if (c.rsvp.closed) add('replies_closed', 'fix', 'settings', 'Replies are closed, so guests could not answer.')
  if (c.rsvp.guestLimit >= 10) add('guest_limit', 'check', 'settings', `Each guest may bring up to ${c.rsvp.guestLimit} people. Lower it unless you mean that.`)

  if (unsentWithoutPhone) {
    add('phones', 'check', 'guests', unsentWithoutPhone === unsent
      ? `None of the ${unsent} guests still to be sent has a phone number, so nothing can be sent by WhatsApp from here.`
      : `${unsentWithoutPhone} of the ${unsent} guests still to be sent have no phone number; send those by hand.`)
  }
  return out
}
