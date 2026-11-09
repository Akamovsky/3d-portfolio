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

  app: {
    head: {
      title: '3D Portfolio',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' }
      ]
    }
  }
})
