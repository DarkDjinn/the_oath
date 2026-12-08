/**
 * The drawings of the stationery styles, as SVG markup. Every colour is one of the page's own
 * (`var(--color-gold)` is the accent, `var(--color-wine)` the second accent), so a drawing follows
 * whatever colours the couple picks. Everything is generated from a fixed seed: the same drawing
 * on the server and in the browser, on every visit.
 */

/** A small repeatable random source (mulberry32). */
function seeded(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const n = (v: number) => Math.round(v * 10) / 10
const svg = (viewBox: string, body: string, attrs = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" ${attrs} aria-hidden="true" focusable="false">${body}</svg>`

// ------------------------------------------------------------- line garden

export type Plant = 'leaves' | 'olive' | 'blooms'

/** One leaf as an outline with its midrib, growing from (x, y) at `angle` degrees. */
function leaf(x: number, y: number, angle: number, length: number, width: number) {
  const l = n(length), w = n(width)
  return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(angle)})"><path d="M0 0C${n(l * 0.3)} ${-w} ${n(l * 0.75)} ${-w} ${l} 0C${n(l * 0.75)} ${w} ${n(l * 0.3)} ${w} 0 0Z"/><path d="M0 0L${n(l * 0.82)} 0"/></g>`
}
/** A five-petalled flower in outline. */
function bloom(x: number, y: number, r: number, turn: number) {
  let out = `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(turn)})">`
  for (let i = 0; i < 5; i++) out += `<path transform="rotate(${i * 72})" d="M0 0C${n(-r * 0.55)} ${n(-r * 0.35)} ${n(-r * 0.5)} ${n(-r)} 0 ${n(-r)}C${n(r * 0.5)} ${n(-r)} ${n(r * 0.55)} ${n(-r * 0.35)} 0 0Z"/>`
  return `${out}<circle r="${n(r * 0.16)}"/></g>`
}

/**
 * A branch along a gentle curve from `from` to `to`, with leaves (and, by plant, olives or
 * flowers) on both sides. Returns paths only; the caller sets the stroke.
 */
function branch(plant: Plant, from: [number, number], to: [number, number], bend: number, rand: () => number) {
  const [x0, y0] = from, [x1, y1] = to
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy)
  // control point off the middle of the line, to one side
  const cx = (x0 + x1) / 2 - (dy / len) * bend, cy = (y0 + y1) / 2 + (dx / len) * bend
  let out = `<path d="M${n(x0)} ${n(y0)}Q${n(cx)} ${n(cy)} ${n(x1)} ${n(y1)}"/>`
  const steps = Math.max(4, Math.round(len / (plant === 'olive' ? 15 : 19)))
  for (let i = 1; i <= steps; i++) {
    const t = i / (steps + 0.4)
    const px = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1
    const py = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1
    const heading = Math.atan2(2 * (1 - t) * (cy - y0) + 2 * t * (y1 - cy), 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx)) * 180 / Math.PI
    const side = i % 2 ? 1 : -1
    const size = (plant === 'olive' ? 17 : 22) * (1 - t * 0.35) * (0.85 + rand() * 0.3)
    out += leaf(px, py, heading + side * (plant === 'olive' ? 34 : 48) + (rand() - 0.5) * 12, size, plant === 'olive' ? size * 0.14 : size * 0.26)
    if (plant === 'olive' && i % 3 === 0) out += `<ellipse cx="${n(px - side * 5)}" cy="${n(py + 6)}" rx="2.6" ry="3.6" transform="rotate(${n(heading)} ${n(px)} ${n(py)})"/>`
    if (plant === 'blooms' && i % 4 === 2) {
      const a = (heading - side * 70) * Math.PI / 180
      out += `<path d="M${n(px)} ${n(py)}L${n(px + Math.cos(a) * 15)} ${n(py + Math.sin(a) * 15)}"/>` + bloom(px + Math.cos(a) * 22, py + Math.sin(a) * 22, 9 + rand() * 4, rand() * 72)
    }
  }
  if (plant === 'blooms') out += bloom(x1, y1, 12, 20)
  else out += leaf(x1, y1, Math.atan2(y1 - cy, x1 - cx) * 180 / Math.PI, 20, plant === 'olive' ? 3 : 5.5)
  return out
}
const lines = (body: string) => `<g fill="none" stroke="var(--color-gold)" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round">${body}</g>`

/** Branches fanning out of one corner (drawn for the top left; the page mirrors it for the others). */
export function botanicalCorner(plant: Plant): string {
  const r = seeded(11)
  return svg('0 0 200 240', lines(
    branch(plant, [-6, -6], [168, 34], -16, r)
    + branch(plant, [-6, -6], [40, 214], 18, r)
    + branch(plant, [6, 6], [112, 122], 10, r),
  ))
}

/** A wreath: two branches rising from the bottom round a circle, open at the top. */
export function botanicalWreath(plant: Plant): string {
  const r = seeded(23)
  const R = 128, c = 150
  const at = (deg: number): [number, number] => [c + Math.cos(deg * Math.PI / 180) * R, c + Math.sin(deg * Math.PI / 180) * R]
  // Angles run clockwise from the right; 90 is the bottom of the circle, 270 the top.
  const side = (dir: 1 | -1) => {
    const start = 90 + dir * 4, sweep = 152
    const [sx, sy] = at(start), [ex, ey] = at(start + dir * sweep)
    let out = `<path d="M${n(sx)} ${n(sy)}A${R} ${R} 0 0 ${dir === 1 ? 1 : 0} ${n(ex)} ${n(ey)}"/>`
    const steps = plant === 'olive' ? 19 : 15
    for (let i = 1; i <= steps; i++) {
      const t = i / steps
      const deg = start + dir * sweep * t
      const [px, py] = at(deg)
      const heading = deg + dir * 90
      const out1 = i % 2 ? 1 : -1 // alternately outside and inside the ring
      const size = (plant === 'olive' ? 17 : 21) * (1 - t * 0.3) * (0.85 + r() * 0.3)
      out += leaf(px, py, heading + out1 * (plant === 'olive' ? 32 : 46), size, plant === 'olive' ? size * 0.14 : size * 0.26)
      if (plant === 'olive' && i % 3 === 0) { const [ox, oy] = at(deg + dir * 3); out += `<ellipse cx="${n(ox + Math.cos(deg * Math.PI / 180) * 8)}" cy="${n(oy + Math.sin(deg * Math.PI / 180) * 8)}" rx="2.6" ry="3.6" transform="rotate(${n(heading)} ${n(ox)} ${n(oy)})"/>` }
      if (plant === 'blooms' && i % 4 === 2) { const [bx, by] = [c + Math.cos(deg * Math.PI / 180) * (R + 15), c + Math.sin(deg * Math.PI / 180) * (R + 15)]; out += bloom(bx, by, 8 + r() * 3, r() * 72) }
    }
    return out + (plant === 'blooms' ? bloom(ex, ey, 10, 10) : leaf(ex, ey, start + dir * sweep + dir * 90, 18, plant === 'olive' ? 2.6 : 5))
  }
  return svg('0 0 300 300', lines(side(1) + side(-1)))
}

// ------------------------------------------------------------ painted bloom

/**
 * A spray of loosely painted flowers and leaves for one corner (drawn for the top left).
 * Soft translucent shapes, their edges roughened so they read as brush marks, not vector art.
 */
export function paintedSpray(seed = 5): string {
  const r = seeded(seed)
  const id = `cd-paint-${seed}`
  let leaves = '', flowers = ''
  const flower = (x: number, y: number, size: number, deep: boolean) => {
    const petals = 6 + Math.floor(r() * 3)
    let out = `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(r() * 60)})">`
    for (let ring = 0; ring < 2; ring++) {
      for (let i = 0; i < petals; i++) {
        const len = size * (ring ? 0.58 : 1) * (0.82 + r() * 0.3)
        out += `<ellipse transform="rotate(${n(i * 360 / petals + ring * 24 + r() * 14)})" cx="0" cy="${n(-len * 0.52)}" rx="${n(len * 0.36)}" ry="${n(len * 0.56)}" style="fill:${deep || ring ? 'var(--color-gold)' : 'color-mix(in srgb, var(--color-gold) 62%, var(--color-ground))'};opacity:${n(0.34 + r() * 0.22)}"/>`
      }
    }
    return `${out}<circle r="${n(size * 0.17)}" style="fill:color-mix(in srgb, var(--color-gold) 70%, #000);opacity:0.55"/></g>`
  }
  const paintLeaf = (x: number, y: number, angle: number, length: number) =>
    `<path transform="translate(${n(x)} ${n(y)}) rotate(${n(angle)})" d="M0 0C${n(length * 0.25)} ${n(-length * 0.26)} ${n(length * 0.75)} ${n(-length * 0.22)} ${n(length)} 0C${n(length * 0.7)} ${n(length * 0.2)} ${n(length * 0.25)} ${n(length * 0.24)} 0 0Z" style="fill:${r() > 0.4 ? 'var(--color-wine)' : 'color-mix(in srgb, var(--color-wine) 55%, var(--color-ground))'};opacity:${n(0.42 + r() * 0.3)}"/>`

  // leaves fan away from the corner, behind the flowers
  for (let i = 0; i < 15; i++) {
    const a = 4 + r() * 82
    const d = 40 + r() * 105
    leaves += paintLeaf(Math.cos(a * Math.PI / 180) * d, Math.sin(a * Math.PI / 180) * d, a + (r() - 0.5) * 50, 42 + r() * 46)
  }
  flowers += flower(62, 58, 62, true) + flower(150, 34, 44, false) + flower(30, 150, 46, false) + flower(118, 122, 30, true) + flower(206, 74, 24, true) + flower(74, 214, 22, false)
  return svg('0 0 280 280', `<defs><filter id="${id}" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="${seed}" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="9"/><feGaussianBlur stdDeviation="0.35"/></filter></defs><g filter="url(#${id})">${leaves}${flowers}</g>`)
}

// -------------------------------------------------------------- folk garden

/** A band of mirrored folk flowers: a tulip in the middle, curling stems, leaves and berries to both sides. */
export function folkBand(): string {
  const half = `
    <path d="M150 96C150 70 163 56 186 52" fill="none" stroke-width="3.4"/>
    <path d="M150 78C168 78 196 84 214 70C228 59 226 40 211 37C200 35 193 44 198 52" fill="none" stroke-width="3.2"/>
    <path d="M214 70C236 76 262 70 276 52" fill="none" stroke-width="3"/>
    <path d="M186 52C194 34 214 22 232 26C226 44 206 56 186 52Z"/>
    <path d="M168 86C182 98 204 100 220 90C204 80 182 78 168 86Z"/>
    <path d="M236 73C246 90 266 96 282 90C272 76 252 68 236 73Z"/>
    <path d="M276 52C272 34 282 18 298 14C304 30 294 48 276 52Z"/>
    <path d="M250 58C252 44 262 36 272 36C272 48 264 58 250 58Z"/>
    <circle cx="204" cy="52" r="4.6"/><circle cx="244" cy="38" r="4"/><circle cx="296" cy="62" r="4.4"/><circle cx="182" cy="108" r="3.6"/>
    <g style="fill:var(--color-wine)"><circle cx="226" cy="96" r="3.4"/><circle cx="262" cy="20" r="3.4"/><circle cx="298" cy="84" r="3"/><circle cx="166" cy="50" r="3"/></g>`
  const tulip = `
    <path d="M150 100L150 60" fill="none" stroke-width="3.6"/>
    <path d="M150 64C132 62 122 44 126 18C136 22 144 30 150 40C156 30 164 22 174 18C178 44 168 62 150 64Z"/>
    <path d="M150 40L150 12" fill="none" stroke-width="3" style="stroke:var(--color-ground)"/>
    <path d="M150 4C155 10 155 18 150 24C145 18 145 10 150 4Z"/>`
  return svg('0 0 300 112', `<g fill="var(--color-gold)" stroke="var(--color-gold)" stroke-width="0" stroke-linecap="round">${tulip}<g>${half}</g><g transform="translate(300 0) scale(-1 1)">${half}</g></g>`, 'preserveAspectRatio="xMidYMid meet"')
}

// ------------------------------------------------------------- evening glow

/** Lights drifting down from the top: large soft discs, or a fine dust. Denser near the top. */
export function glowLights(kind: 'bokeh' | 'dust'): string {
  const r = seeded(kind === 'bokeh' ? 41 : 97)
  let out = ''
  const count = kind === 'bokeh' ? 54 : 190
  for (let i = 0; i < count; i++) {
    const depth = r() ** 1.9 // most of them near the top
    const x = r() * 375, y = depth * 330 - 6
    const fade = 1 - depth
    if (kind === 'bokeh') {
      const radius = 4 + r() * 17
      const alpha = (0.1 + r() * 0.34) * (0.35 + fade * 0.65)
      out += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(radius)}" style="fill:${r() > 0.5 ? 'var(--color-gold)' : 'var(--color-wine)'};opacity:${n(alpha * 10) / 10 || 0.1}"/>`
      if (r() > 0.6) out += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(radius)}" fill="none" style="stroke:var(--color-wine);opacity:${n(alpha + 0.12)}" stroke-width="0.7"/>`
    }
    else {
      out += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(0.5 + r() * 1.7)}" style="fill:${r() > 0.35 ? 'var(--color-gold)' : 'var(--color-wine)'};opacity:${n(0.25 + r() * 0.7 * (0.3 + fade * 0.7))}"/>`
    }
  }
  return svg('0 0 375 330', out, 'preserveAspectRatio="xMidYMin slice"')
}

/** Paper grain for the colour wash, as a CSS background image. */
export const GRAIN = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><filter id="g"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" seed="4"/><feColorMatrix values="0 0 0 0 0.35  0 0 0 0 0.3  0 0 0 0 0.25  0 0 0 0.5 -0.12"/></filter><rect width="240" height="240" filter="url(#g)"/></svg>')}")`
