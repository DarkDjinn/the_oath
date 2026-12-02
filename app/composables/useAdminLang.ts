import { formatMoney } from '#shared/budget'
import { HE, HE_SERVER } from '~/admin-i18n/he'

/**
 * The admin panel in English or Hebrew. This is the language of the person managing the
 * invitation, kept apart from the guest-side language (its own cookie and state), so switching
 * it never changes what the couple sees when they preview their invitation.
 *
 * Text is keyed by its English wording, which is also the fallback:
 *   t      a sentence; values go in as {placeholders} with a params object
 *   tn     singular and plural as two whole sentences, then the count
 *   msg    marks text kept in data (a label in a map); show it later with t(label)
 *   plain  text that is copied, sent or put in a dialog/placeholder: no direction marks
 *   loose  a message that came from the server
 * tests/unit/adminI18n.test.ts checks that every text given to these has a Hebrew entry.
 */
export type AdminLang = 'en' | 'he'
type Params = Record<string, string | number>

/** Marks text that lives in data so the translation test can find it. Translate it with `t()` where it is shown. */
export const msg = (text: string) => text

// A name or number inside a Hebrew sentence is wrapped in "isolate" marks, so Latin text and
// digits keep their own order instead of being rearranged by the right-to-left line around them.
const FSI = '⁨', LRI = '⁦', PDI = '⁩'
const fillIn = (text: string, params: Params | undefined, isolate: boolean) =>
  params ? text.replace(/\{(\w+)\}/g, (_, key) => (isolate ? `${FSI}${params[key] ?? ''}${PDI}` : String(params[key] ?? ''))) : text

let patterns: { match: RegExp, names: string[], he: string }[] | undefined
/** Hebrew for a server message. Messages with values in them ("…at most 20…") are matched against entries written with `{placeholders}`. */
function looseHebrew(text: string): string {
  const exact = HE[text]
  if (exact) return exact
  // A guest's history lists several edits in one line ("Changed phone number; language to en"): translate each.
  if (text.startsWith('Changed ') && text.includes('; ')) {
    const [first, ...rest] = text.slice(8).split('; ').map(part => looseHebrew(`Changed ${part}`))
    return [first, ...rest.map(part => part.replace(/^שונה: /, ''))].join('; ')
  }
  patterns ??= HE_SERVER.filter(([en]) => en.includes('{')).map(([en, he]) => {
    const names: string[] = []
    const source = en.split(/\{(\w+)\}/).map((part, i) => (i % 2 ? (names.push(part), '(.+?)') : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('')
    return { match: new RegExp(`^${source}$`, 's'), names, he }
  })
  for (const p of patterns) {
    const found = p.match.exec(text)
    if (found) return fillIn(p.he, Object.fromEntries(p.names.map((name, i) => [name, found[i + 1]!])), true)
  }
  return text
}

export function translateAdmin(lang: AdminLang, text: string, params?: Params, isolate = true): string {
  return lang === 'he' ? fillIn(HE[text] ?? text, params, isolate) : fillIn(text, params, false)
}
export const translateServerMessage = (lang: AdminLang, text: string) => (lang === 'he' ? looseHebrew(text) : text)

/** The language right now, for helpers called outside a component's setup (formatters, error handlers). */
export function currentAdminLang(): AdminLang {
  try { return useState<AdminLang>('admin-lang').value === 'he' ? 'he' : 'en' }
  catch { return 'en' }
}

export function useAdminLang() {
  const cookie = useCookie<AdminLang | null>('admin_lang', { maxAge: 60 * 60 * 24 * 365, sameSite: 'lax', path: '/' })
  const lang = useState<AdminLang>('admin-lang', () => (cookie.value === 'he' ? 'he' : 'en'))
  const t = (text: string, params?: Params) => translateAdmin(lang.value, text, params)
  return {
    lang,
    dir: computed(() => (lang.value === 'he' ? 'rtl' as const : 'ltr' as const)),
    /** `lang` and `dir` for the page, for `useHead`. */
    htmlAttrs: computed(() => ({ lang: lang.value, dir: lang.value === 'he' ? 'rtl' as const : 'ltr' as const, class: '' })),
    t,
    tn: (one: string, many: string, n: number, params?: Params) => t(n === 1 ? one : many, { n, ...params }),
    plain: (text: string, params?: Params) => translateAdmin(lang.value, text, params, false),
    loose: (text: string) => translateServerMessage(lang.value, text),
    /** An amount that keeps its sign and symbol in place inside a Hebrew line. */
    money: (value: number) => (lang.value === 'he' ? `${LRI}${formatMoney(value)}${PDI}` : formatMoney(value)),
    setLang(next: AdminLang) {
      lang.value = next
      cookie.value = next
    },
  }
}
