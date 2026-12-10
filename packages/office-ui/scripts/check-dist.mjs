// The built package must load in plain Node ESM (as test runners and SSR load it), not only through a bundler:
// every relative import needs its .js extension. Run after the build.
const ui = await import(new URL('../dist/index.js', import.meta.url).href)
if (typeof ui.Shell !== 'function' || typeof ui.variation !== 'function') {
  throw new Error('dist/index.js loaded but is missing its exports')
}
console.log(`dist loads in Node: ${Object.keys(ui).length} exports`)
