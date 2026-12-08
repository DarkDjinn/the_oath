import { describe, expect, it } from 'vitest'
import { HE_PARTS } from '../../app/admin-i18n/he'
import { FONT_ROLES, FONTS } from '../../shared/design/fonts'
import { BACKGROUND_PLACES, COLOUR_ROLES, CONTRAST_RULES, PRESETS, THEMES } from '../../shared/themes'

/**
 * The design studio shows text that lives in the catalogue of styles (shared/themes.ts and
 * shared/design/fonts.ts), which stays in English because the server validates designs with it.
 * The studio translates each piece where it is shown, from app/admin-i18n/he/designData.ts.
 * This collects everything the studio can show, for every style (the one-off styles made for a
 * single couple too), and fails when a piece has no Hebrew or the Hebrew has an entry nothing uses.
 */
const catalogue = new Set<string>()
for (const theme of Object.values(THEMES)) {
  catalogue.add(theme.name).add(theme.description).add(theme.photos.hero).add(theme.photos.second)
  for (const option of Object.values(theme.options)) {
    catalogue.add(option.label)
    Object.values(option.choices).forEach(choice => catalogue.add(choice))
  }
  // what the studio says when two of the style's own colours are too close to read
  theme.contrast?.forEach(rule => catalogue.add(rule.what))
}
CONTRAST_RULES.forEach(rule => catalogue.add(rule.what))
Object.values(PRESETS).forEach(preset => catalogue.add(preset.name))
Object.values(COLOUR_ROLES).forEach(label => catalogue.add(label))
Object.values(BACKGROUND_PLACES).forEach(label => catalogue.add(label))
Object.values(FONT_ROLES).forEach(role => catalogue.add(role.label))
// A typeface's own name ("Frank Ruhl Libre") stays as it is; only its description is translated.
Object.values(FONTS).forEach(font => catalogue.add(font.mood))
const typefaceNames = Object.values(FONTS).map(font => font.label)

const he = HE_PARTS.designData
const hebrewLetters = /[֐-׿]/

describe('Hebrew design studio', () => {
  it('finds the catalogue', () => {
    expect(Object.keys(THEMES).length).toBeGreaterThan(1)
    expect(catalogue.size).toBeGreaterThan(100)
  })

  it('has Hebrew for every piece of catalogue text the studio shows', () => {
    expect([...catalogue].filter(text => !(text in he))).toEqual([])
  })

  it('has no leftovers: every entry is still in the catalogue', () => {
    expect(Object.keys(he).filter(text => !catalogue.has(text))).toEqual([])
  })

  it('is actually Hebrew, with nothing left empty', () => {
    expect(Object.entries(he).filter(([, text]) => !hebrewLetters.test(text) || text !== text.trim()).map(([en]) => en)).toEqual([])
  })

  it('leaves the names of typefaces alone', () => {
    expect(typefaceNames.filter(name => name in he)).toEqual([])
  })
})
