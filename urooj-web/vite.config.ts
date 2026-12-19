import { defineConfig } from 'vite'
import preact from '@preact/preset-vite'
import { readFileSync } from 'node:fs'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

export default defineConfig({
  // Relative paths, so the app works wherever it is hosted (maazahmadshaikh.github.io/apps/urooj/app/).
  base: './',
  plugins: [preact()],
  define: { __APP_VERSION__: JSON.stringify(version) },
  build: { outDir: 'dist', target: 'es2022', sourcemap: false },
})
