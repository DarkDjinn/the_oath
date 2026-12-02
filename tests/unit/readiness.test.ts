import { describe, expect, it } from 'vitest'
import { defaultContent, type CampaignContent } from '../../shared/campaign'
import { sendChecks } from '../../shared/readiness'

const TODAY = new Date('2027-01-10T12:00:00Z')
function ready(change: (c: CampaignContent) => void = () => {}) {
  const content = defaultContent({ he: { first: 'דנה', second: 'יואב' }, en: { first: 'Dana', second: 'Yoav' } })
  content.date = '2027-05-20'
  content.rsvpBy = '2027-05-01'
  content.rsvp.guestLimit = 2
  content.links.waze = 'https://waze.com/ul?x'
  for (const l of ['he', 'en'] as const) content.venue[l] = { name: 'The Orchard', address: '5 Olive Road, Haifa' }
  change(content)
  return content
}
const ids = (content: CampaignContent, rest: Partial<Parameters<typeof sendChecks>[0]> = {}) =>
  sendChecks({ content, status: 'live', unsent: 10, unsentWithoutPhone: 0, ...rest }, TODAY).map(c => c.id)

describe('before-you-send checks', () => {
  it('has nothing to say about a finished invitation', () => {
    expect(ids(ready())).toEqual([])
  })

  it('stops on an invitation guests cannot open or answer', () => {
    expect(ids(ready(), { status: 'draft' })).toEqual(['not_open'])
    expect(ids(ready(), { status: 'archived' })).toEqual(['closed'])
    expect(ids(ready(c => (c.rsvp.closed = true)))).toEqual(['replies_closed'])
  })

  it('catches a missing or sample venue, in the offered languages only', () => {
    expect(ids(ready(c => (c.venue.en.address = '')))).toEqual(['venue'])
    const sample = sendChecks({ content: ready(c => (c.venue.en = { name: 'Venue Name', address: '1 Example Street, City' })), status: 'live', unsent: 1, unsentWithoutPhone: 0 }, TODAY)
    expect(sample.map(c => c.id)).toEqual(['venue_sample'])
    expect(sample[0]).toMatchObject({ level: 'fix', where: 'details' })
    expect(sample[0]!.text).toContain('English')
    // Russian is not offered, so its empty venue is nobody's problem
    expect(ids(ready(c => (c.venue.ru = { name: '', address: '' })))).toEqual([])
    expect(ids(ready(c => c.languages.push('ru')))).toEqual(['names', 'venue'])
  })

  it('catches dates that cannot be right', () => {
    expect(ids(ready(c => (c.date = '')))).toEqual(['date'])
    expect(ids(ready(c => (c.date = '2026-12-31')))).toEqual(['date_past', 'reply_by_late'])
    expect(ids(ready(c => (c.rsvpBy = '2027-06-01')))).toEqual(['reply_by_late'])
    expect(ids(ready(c => (c.rsvpBy = '')))).toEqual(['reply_by'])
  })

  it('points out something said in one language and not another', () => {
    const one = sendChecks({ content: ready(c => (c.notes.he = 'להביא בגד ים')), status: 'live', unsent: 1, unsentWithoutPhone: 0 }, TODAY)
    expect(one.map(c => c.id)).toEqual(['notes_partial'])
    expect(one[0]!.text).toBe('The note for guests is written in Hebrew but not in English.')
    expect(ids(ready(c => { c.dressCode.he = 'א'; c.dressCode.en = 'a' }))).toEqual([])
  })

  it('questions a missing map link and a very high guest limit', () => {
    expect(ids(ready(c => (c.links.waze = '')))).toEqual(['map'])
    expect(ids(ready(c => (c.rsvp.guestLimit = 20)))).toEqual(['guest_limit'])
    expect(ids(ready(c => (c.links = { googleMaps: 'https://maps.google.com/?q=Venue+Name', waze: '' })))).toEqual(['map_sample'])
    expect(ids(ready(c => (c.links = { googleMaps: '', waze: 'https://waze.com/ul?q=Venue%20Name&navigate=yes' })))).toEqual(['map_sample'])
    expect(ids(ready(c => (c.venue.he = { name: 'שם המקום', address: 'רחוב הזית 5, חיפה' })))).toEqual(['venue_sample'])
  })

  it('counts guests who cannot be reached by WhatsApp', () => {
    const text = (without: number) => sendChecks({ content: ready(), status: 'live', unsent: 80, unsentWithoutPhone: without }, TODAY)[0]?.text
    expect(text(80)).toContain('None of the 80 guests')
    expect(text(3)).toContain('3 of the 80 guests')
    expect(text(0)).toBeUndefined()
  })
})
