// Copies the built app (dist/) to ../urooj/app/, where GitHub Pages serves it as
// maazahmadshaikh.github.io/apps/urooj/app/. Run `npm run build` first; commit the result only when releasing.
import { cpSync, existsSync, rmSync } from 'node:fs'
const target = new URL('../../urooj/app/', import.meta.url)
if (!existsSync(new URL('../dist/index.html', import.meta.url))) throw new Error('run npm run build first')
rmSync(target, { recursive: true, force: true })
cpSync(new URL('../dist/', import.meta.url), target, { recursive: true })
console.log(`copied dist/ to ${target.pathname}`)
