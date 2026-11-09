
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  // SPA mode: this is a WebGL experience with no server-rendered content.
  // Disabling SSR drops the Nitro server entirely, so the build deploys as
  // static files to any host and the canvas never fights hydration.
  ssr: false,

  imports: {
    dirs: ['stores']
  },

  /**
   * DRACOLoader references three's bundled decoder via
   * `new URL('../libs/draco/...', import.meta.url)`. Vite emits those as hashed
   * assets under /_nuxt/ and the build manifest makes Nuxt emit modulepreload /
   * prefetch tags for them in index.html — so every visitor downloads ~1.3MB of
   * decoder that is never used. createDesk.ts calls setDecoderPath('/draco/')
   * and fetches the decoder from public/draco/ at runtime instead.
   *
   * These are asset URLs, not import specifiers, so neither resolve.alias nor a
   * Vite plugin can intercept them, and Nuxt merges app.head.link rather than
   * replacing it. Stripping the hint tags after generation is the reliable fix:
   * the files stay in the build (harmless, never requested) and the browser
   * stops fetching them on first paint.
   */
  hooks: {
    close: () => {
      const indexPath = join(process.cwd(), '.output/public/index.html')
      const html = readFileSync(indexPath, 'utf8')
      const stripped = html.replace(/<link[^>]*\/draco[^>]*>/g, '')
      if (stripped !== html) writeFileSync(indexPath, stripped)
    }
  },

  app: {
    head: {
      title: '3D Portfolio',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' }
      ],
      link: [{ rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' }]
    }
  }
})
