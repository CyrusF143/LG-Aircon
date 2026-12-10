// https://github.com/michael-ciniawsky/postcss-load-config

import autoprefixer from 'autoprefixer'

/**
 * Wraps Quasar's framework CSS in `@layer quasar`.
 *
 * Quasar's CSS is unlayered, and unlayered CSS beats every Tailwind layer no
 * matter the specificity (e.g. Quasar's `h1 { font-size: 6rem }` would beat a
 * `text-2xl` utility). src/css/app.css declares the layer order
 * `theme, base, quasar, components, utilities`, so Quasar still overrides
 * Tailwind's preflight (legacy pages keep their look) while Tailwind
 * utilities win in the new components. See docs/ui-redesign-plan.md §10.1.
 */
function layerQuasar() {
  return {
    postcssPlugin: 'layer-quasar',
    Once(root, { AtRule }) {
      const file = (root.source?.input?.file || '').replace(/\\/g, '/')
      if (!/\/node_modules\/quasar\/(dist|src)\//.test(file)) return
      const layer = new AtRule({ name: 'layer', params: 'quasar' })
      // @charset / @import must stay at the top level.
      root.each((node) => {
        if (node.type === 'atrule' && ['charset', 'import'].includes(node.name)) return
        layer.append(node.clone())
        node.remove()
      })
      root.append(layer)
      // Quasar's CSS is imported before app.css, and a layer's position is set
      // where it first appears, so the full order must be declared here.
      root.prepend(new AtRule({ name: 'layer', params: 'theme, base, quasar, components, utilities' }))
    },
  }
}
layerQuasar.postcss = true

export default {
  plugins: [
    layerQuasar(),
    // https://github.com/postcss/autoprefixer
    autoprefixer({
      overrideBrowserslist: [
        'last 4 Chrome versions',
        'last 4 Firefox versions',
        'last 4 Edge versions',
        'last 4 Safari versions',
        'last 4 Android versions',
        'last 4 ChromeAndroid versions',
        'last 4 FirefoxAndroid versions',
        'last 4 iOS versions',
      ],
    }),
  ],
}
