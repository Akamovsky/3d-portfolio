
import type { Plugin } from 'vite'

// Node env is read via globalThis so nuxt.config typechecks without @types/node.
const env =
  (globalThis as unknown as { process?: { env?: Record<string, string | undefined> } }).process
    ?.env ?? {}

// Deploy base path (e.g. FOLANY_BASE_URL=/3dportfolio/ for GitHub Pages
// project hosting); defaults to the domain root for local builds.
const rawBaseURL = env.FOLANY_BASE_URL || '/'
const baseURL = rawBaseURL.endsWith('/') ? rawBaseURL : `${rawBaseURL}/`

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  // Shared glass design tokens for every popup/panel/tag (see glass.css).
  css: ['~/assets/css/glass.css'],

  // SPA mode: this is a WebGL experience with no server-rendered content.
  // Disabling SSR drops the Nitro server entirely, so the build deploys as
  // static files to any host and the canvas never fights hydration.
  ssr: false,

  imports: {
    dirs: ['stores']
  },

  hooks: {
    // Companion to the Vite plugin below: strip the draco decoder entries
    // from the chunk manifest itself, so the served SPA shell never emits
    // modulepreload/prefetch link tags for files that are not shipped.
    'build:manifest'(manifest) {
      for (const key of Object.keys(manifest)) {
        if (key.includes('draco_decoder') || key.includes('draco_wasm_wrapper')) {
          delete manifest[key]
        }
      }
    }
  },

  vite: {
    plugins: [
      {
        name: 'drop-draco-decoder-assets',
        // The desk/flashlight rigs serve the Draco decoder from public/draco/
        // (setDecoderPath('/draco/')). three's DRACOLoader also statically
        // references its own bundled decoder via `new URL(..., import.meta.url)`,
        // so Vite emits ~1.3MB of decoder files AND the build manifest
        // modulepreloads them into every page. They are never fetched — drop
        // them at emit time, which also removes the manifest preload hints.
        generateBundle(_options, bundle) {
          for (const name of Object.keys(bundle)) {
            if (name.includes('draco_decoder') || name.includes('draco_wasm_wrapper')) {
              delete bundle[name]
            }
          }
        }
      } satisfies Plugin
    ]
  },

  app: {
    baseURL,
    head: {
      title: '3D Portfolio',
      meta: [
        { charset: 'utf-8' },
        {
          name: 'viewport',
          content:
            'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover'
        }
      ],
      link: [{ rel: 'icon', type: 'image/x-icon', href: `${baseURL}favicon.ico` }]
    }
  }
})
