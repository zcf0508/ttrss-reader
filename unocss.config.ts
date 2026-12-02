import {
  defineConfig,
  presetAttributify,
  presetUno,
  transformerDirectives,
  transformerVariantGroup,
} from 'unocss'

export default defineConfig({
  shortcuts: [
    {
      'border-base': 'border-$c-border',
      'border-dark': 'border-$c-border-dark',

      'bg-base': 'bg-$c-bg-base',
      'bg-active': 'bg-$c-bg-active',
      'bg-hover': 'bg-$c-bg-hover',
      'bg-card': 'bg-$c-bg-card',
      'bg-code': 'bg-$c-bg-code',
      'bg-primary': 'bg-$c-primary',
      'bg-primary-fade': 'bg-$c-primary-fade',

      'text-base': 'text-$c-text-base',
      'text-secondary': 'text-$c-text-secondary',
      'text-secondary-light': 'text-$c-text-secondary-light',
      'text-primary': 'text-$c-primary',
      'text-inverted': 'text-$c-bg-base',

      'btn-base': 'cursor-pointer select-none disabled:opacity-50 disabled:pointer-events-none transition-colors duration-150',
      'btn-solid': 'btn-base inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-medium bg-$c-primary text-inverted',
      'btn-outline': 'btn-base inline-flex items-center justify-center gap-2 rounded-full border border-dark px-4 py-2 text-sm',
      'btn-text': 'btn-base inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-sm text-secondary',
      'btn-icon': 'btn-base inline-flex items-center justify-center rounded-full h-9 w-9 text-secondary',

      'input-base': 'w-full rounded-lg bg-transparent px-3 py-2 text-sm outline-none border border-dark focus:border-$c-primary placeholder:text-$c-text-secondary-light transition-colors',

      'page-header': 'sticky top-0 z-20 border-b border-base bg-base backdrop-blur-md',
      'x-divider': 'border-t border-base',
    },
  ],
  presets: [
    presetUno(),
    presetAttributify(),
  ],
  transformers: [
    transformerDirectives(),
    transformerVariantGroup(),
  ],
  theme: {
    colors: {
      primary: {
        DEFAULT: 'var(--c-primary)',
        active: 'var(--c-primary-active)',
        fade: 'var(--c-primary-fade)',
      },
      danger: {
        DEFAULT: 'var(--c-danger)',
        active: 'var(--c-danger-active)',
      },
    },
  },
  rules: [
    [/^scrollbar-hide$/, (_, { constructCSS }) => {
      let res = constructCSS({ 'scrollbar-width': 'none' })
      res += `\n${res.replace('{scrollbar-width:none;}', '::-webkit-scrollbar{display: none;}')}`
      return res
    }],
    [/^h-100dvh$/, (_, { constructCSS }) => {
      let res = constructCSS({ height: '100vh' })
      res += `\n${res.replace('{height:100vh;}', '{height:100vh;height:100dvh;}')}`
      return res
    }],
  ],
})
