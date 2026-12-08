import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { fontsForRole, FONT_ROLES, type FontRole } from '../../shared/design/fonts'
import { backgroundBehindOpening, DEFAULT_BACKGROUND, normaliseBackground, normaliseDesign, PRESETS, THEMES, VEIL } from '../../shared/themes'
import { botanicalCorner, botanicalWreath, folkBand, glowLights, paintedSpray } from '../../app/themes/card/art'

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
const IDS = Object.keys(THEMES).filter(id => id.startsWith('card-'))

describe('the stationery styles', () => {
  it('each has a page, a default colourway among its own, and typefaces valid for their roles', () => {
    const map = read('app/themes/index.ts')
    expect(IDS).toHaveLength(9)
    for (const id of IDS) {
      expect(map, id).toContain(`'${id}': card,`)
      const presets = Object.entries(PRESETS).filter(([, p]) => p.theme === id).map(([k]) => k)
      expect(presets.length, id).toBeGreaterThanOrEqual(3)
      expect(presets, id).toContain(THEMES[id]!.preset)
      for (const role of Object.keys(FONT_ROLES) as FontRole[]) expect(Object.keys(fontsForRole(role)), `${id} ${role}`).toContain(THEMES[id]!.lettering![role])
      expect(Object.keys(THEMES[id]!.defaults).sort(), id).toEqual(Object.keys(THEMES[id]!.options).sort())
    }
  })

  it('has a rule in the stylesheet for every choice that changes the look', () => {
    const css = read('app/themes/card/card.css') + read('app/themes/remix/remix.css')
    const page = read('app/themes/card/CardInvitation.vue')
    for (const id of IDS) {
      expect(css, id).toContain(`.cd-${id.slice(5)}`)
      for (const [key, option] of Object.entries(THEMES[id]!.options)) {
        // a choice is either read by the page (which drawing, which mark) or styled by its class
        const used = page.includes(`option('${key}')`) || Object.keys(option.choices).some(choice => css.includes(`rx-o-${key}-${choice}`))
        expect(used, `${id} ${key}`).toBe(true)
      }
    }
  })

  it('draws the same art every time, in the page\'s own colours only', () => {
    const drawings = () => [botanicalCorner('leaves'), botanicalCorner('olive'), botanicalCorner('blooms'), botanicalWreath('blooms'), paintedSpray(5), folkBand(), glowLights('bokeh'), glowLights('dust')]
    const first = drawings()
    expect(drawings()).toEqual(first)
    for (const drawing of first) {
      expect(drawing.startsWith('<svg')).toBe(true)
      expect(drawing).not.toMatch(/NaN|undefined/)
      // no colour of its own, apart from the black that deepens a flower's centre
      expect(drawing.replace(/#000\b/g, '')).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(/i)
    }
  })
})

describe('background picture', () => {
  it('is on the whole page with a readable veil unless the couple says otherwise', () => {
    expect(normaliseDesign({}, 'any').background).toEqual(DEFAULT_BACKGROUND)
    expect(normaliseBackground({ place: 'top', veil: 60 })).toEqual({ place: 'top', veil: 60 })
    expect(normaliseBackground({ place: 'sideways', veil: 'thick' })).toEqual(DEFAULT_BACKGROUND)
  })

  it('never lets the veil drop to where text stops being readable', () => {
    expect(normaliseBackground({ veil: 0 }).veil).toBe(VEIL.min)
    expect(normaliseBackground({ veil: 400 }).veil).toBe(VEIL.max)
    expect(normaliseBackground({ veil: 61.6 }).veil).toBe(62)
  })

  it('stays with the couple when they change style, and reads designs saved before it existed', () => {
    const first = normaliseDesign({ theme: 'nocturne', background: { place: 'top', veil: 55 } }, 'any')
    expect(normaliseDesign({ theme: 'card-wash' }, 'any', first).background).toEqual({ place: 'top', veil: 55 })
    expect(normaliseDesign({ version: 2, theme: 'keepsake' }, 'any').background).toEqual(DEFAULT_BACKGROUND)
  })

  it('knows which styles show it behind their opening', () => {
    expect(backgroundBehindOpening('nocturne')).toBe(true)
    expect(backgroundBehindOpening('card-frame')).toBe(true)
    expect(backgroundBehindOpening('still')).toBe(false)
  })
})
