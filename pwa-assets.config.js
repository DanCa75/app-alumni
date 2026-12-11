import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// Genera los íconos de la app (192, 512, maskable, apple, favicon) a partir del escudo.
// Uso: reemplazá public/escudo.svg y corré `npm run icons`.
export default defineConfig({
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#12284c' } },
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: '#12284c' } },
  },
  images: ['public/escudo.svg'],
})
