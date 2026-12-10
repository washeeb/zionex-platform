// The ZionEX artwork in another edition's or product's colours, as the Suite's pos/scripts/brand-editions.mjs does:
// its accent, light and pale take the Suite's teal family's place, and the app icon's tile takes a dark shade of its
// colour, so icons differ at taskbar size. Navy elsewhere ("Zion", the solid modules on light backgrounds) stays the
// family's.
export function recolour(svg, base, look) {
  const map = { [base.accent]: look.accent, [base.light]: look.light, [base.pale]: look.pale }
  return svg.replace(/#[0-9A-Fa-f]{6}/g, (hex) => map[hex.toUpperCase()] ?? hex)
    .replace(/(<linearGradient id="zx-tile"[^>]*>)(.*?)(<\/linearGradient>)/, (_, open, stops, close) =>
      open + stops.replace(base.tile[0], look.tile[0]).replace(base.tile[1], look.tile[1]) + close)
}

// A product's sign, cut out of the centre module (owner's choice for Zoe, 2026-12-09: "Quiet cross"). A real
// cut-out (a mask), so whatever is behind the logo shows through, on light, dark or a tile. The cross is a little
// above centre, as a Latin cross, and bold enough to read on a 32 px icon.
const CROSS = {
  // The centre module is 84 × 84 at (214, 214) in the artwork's grid.
  mark: { x: 214, y: 214, size: 84 },
  // The loader draws it 16 × 16 at (24, 24).
  loader: { x: 24, y: 24, size: 16 },
}

function crossRects({ x, y, size }) {
  const u = size / 84
  const r = (n) => +(n * u).toFixed(2)
  return `<rect x="${+(x + r(32)).toFixed(2)}" y="${+(y + r(12)).toFixed(2)}" width="${r(20)}" height="${r(62)}" rx="${r(4)}" fill="black"/>`
    + `<rect x="${+(x + r(14)).toFixed(2)}" y="${+(y + r(28)).toFixed(2)}" width="${r(56)}" height="${r(19)}" rx="${r(4)}" fill="black"/>`
}

export function withSymbol(svg, symbol, loader = false) {
  if (symbol !== 'cross') throw new Error(`Unknown symbol "${symbol}"`)
  const at = loader ? CROSS.loader : CROSS.mark
  const id = loader ? 'zx-loader-cross' : 'zx-cross'
  const mask = `<mask id="${id}" maskUnits="userSpaceOnUse" x="${at.x}" y="${at.y}" width="${at.size}" height="${at.size}">`
    + `<rect x="${at.x}" y="${at.y}" width="${at.size}" height="${at.size}" fill="white"/>${crossRects(at)}</mask>`
  const centre = loader
    ? new RegExp(`(<rect class="[^"]*" x="${at.x}" y="${at.y}" width="${at.size}" height="${at.size}"[^>]*?)(/>)`)
    : new RegExp(`(<rect x="${at.x}" y="${at.y}" width="${at.size}" height="${at.size}"[^>]*?)(/>)`)
  if (!centre.test(svg)) throw new Error('The centre module was not found in the artwork')
  const out = svg.replace(centre, `$1 mask="url(#${id})"$2`)
  // The mask goes in <defs> when there is one, otherwise straight after the opening <svg> (the loader has none).
  return out.includes('<defs>') ? out.replace('<defs>', `<defs>${mask}`) : out.replace(/(<svg[^>]*>)/, `$1<defs>${mask}</defs>`)
}
