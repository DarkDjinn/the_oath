import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { HE, HE_PARTS } from '../../app/admin-i18n/he'
import { LANGUAGE_NAMES } from '../../shared/types'

/**
 * The Hebrew admin is keyed by its English text. These checks read the source for every piece of
 * text handed to t(), tn(), msg() or plain(), and for every message the server can answer with,
 * and fail when one has no Hebrew, so a new English string cannot ship untranslated by accident.
 */
const ROOT = join(import.meta.dirname, '../..')
const walk = (dir: string): string[] => readdirSync(join(ROOT, dir)).flatMap((name) => {
  const path = `${dir}/${name}`
  return statSync(join(ROOT, path)).isDirectory() ? walk(path) : [path]
})
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8')

/** Reads a JS string literal starting at `at`. `${…}` in a template becomes `{0}`, `{1}`… */
function literal(source: string, at: number): { text: string, end: number, dynamic: boolean } | null {
  const quote = source[at]
  if (quote !== '\'' && quote !== '"' && quote !== '`') return null
  let text = '', dynamic = false, holes = 0
  for (let i = at + 1; i < source.length; i++) {
    const ch = source[i]!
    if (ch === '\\') {
      const next = source[++i]!
      text += next === 'n' ? '\n' : next
    }
    else if (ch === quote) return { text, end: i + 1, dynamic }
    else if (quote === '`' && ch === '$' && source[i + 1] === '{') {
      let depth = 1
      i += 2
      while (depth && i < source.length) {
        if (source[i] === '{') depth++
        if (source[i] === '}') depth--
        i++
      }
      i--
      dynamic = true
      text += `{${holes++}}`
    }
    else text += ch
  }
  return null
}

/** Every literal passed to the translation helpers in one file. */
function used(source: string): { keys: string[], problems: string[] } {
  const keys: string[] = [], problems: string[] = []
  for (const call of source.matchAll(/(?<![\w.$])(t|tn|msg|plain)\(\s*/g)) {
    let at = call.index + call[0].length
    for (let n = 0; n < (call[1] === 'tn' ? 2 : 1); n++) {
      const found = literal(source, at)
      if (!found) break // a variable: its text was marked with msg() where it was written
      if (found.dynamic) problems.push(`${call[1]}() with \${…} inside the text; pass values as {placeholders}: ${found.text}`)
      keys.push(found.text)
      at = found.end + (/^\s*,\s*/.exec(source.slice(found.end))?.[0].length ?? 0)
    }
  }
  return { keys, problems }
}

const UI_FILES = [...walk('app/pages/admin'), ...walk('app/components'), ...walk('app/composables')].filter(f => /\.(vue|ts)$/.test(f))
const uiKeys = new Set<string>(Object.values(LANGUAGE_NAMES))
const uiProblems: string[] = []
for (const file of UI_FILES) {
  const { keys, problems } = used(read(file))
  keys.forEach(k => uiKeys.add(k))
  uiProblems.push(...problems.map(p => `${file}: ${p}`))
}

/** Messages the admin API can answer with, values replaced by {0}, {1}… */
const SERVER_FILES = [...walk('server/core'), ...walk('server/api/admin'), ...walk('server/utils')].filter(f => f.endsWith('.ts'))
const serverKeys = new Set<string>()
for (const file of SERVER_FILES) {
  const source = read(file)
  for (const call of source.matchAll(/new ValidationError\(\s*'[\w]+',\s*|new NotFoundError\(\s*|\bmessage:\s*/g)) {
    const found = literal(source, call.index + call[0].length)
    if (found) serverKeys.add(found.text)
  }
}

const hebrewLetters = /[֐-׿]/
const holes = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map(m => m[1]!)

describe('Hebrew admin', () => {
  it('passes values as placeholders, never inside the text', () => {
    expect(uiProblems).toEqual([])
  })

  it('has Hebrew for every piece of admin text', () => {
    expect([...uiKeys].filter(k => !(k in HE))).toEqual([])
  })

  it('has Hebrew for every message the admin API answers with', () => {
    expect([...serverKeys].filter(k => !(k in HE_PARTS.errors))).toEqual([])
  })

  it('has no leftovers: every entry is still used', () => {
    const { errors, designData, serverData, ...ui } = HE_PARTS
    void designData // checked against the design catalogue in adminI18nDesign.test.ts
    void serverData // text the server sends as data (history, sending progress), which no scan can list
    expect(Object.values(ui).flatMap(part => Object.keys(part)).filter(k => !uiKeys.has(k))).toEqual([])
    expect(Object.keys(errors).filter(k => !serverKeys.has(k) && !uiKeys.has(k))).toEqual([])
  })

  it('defines each text once', () => {
    const seen = new Map<string, string>(), twice: string[] = []
    for (const [part, entries] of Object.entries(HE_PARTS)) {
      for (const key of Object.keys(entries)) {
        if (seen.has(key)) twice.push(`"${key}" in ${seen.get(key)} and ${part}`)
        seen.set(key, part)
      }
    }
    expect(twice).toEqual([])
  })

  it('uses only the values the English text has, and is actually Hebrew', () => {
    // Hebrew may drop a value ("one guest" needs no number) but never use one the English does not have
    expect(Object.entries(HE).filter(([en, he]) => holes(he).some(h => !holes(en).includes(h))).map(([en]) => en)).toEqual([])
    // a few entries are the same in both languages (a brand name, an arrow, a symbol)
    const same = Object.entries(HE).filter(([, he]) => !hebrewLetters.test(he)).map(([en]) => en)
    expect(same.filter(en => /[a-z]{4,}/i.test(HE[en]!))).toEqual([])
  })
})
