/**
 * Resolve a `public/` asset path against the deploy base URL so the build
 * works both at the domain root and under a subpath (e.g. `/3dportfolio/`).
 * Nuxt sets `app.baseURL` and Vite exposes it as `import.meta.env.BASE_URL`.
 */
export function publicPath(path: string): string {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '')
  const clean = path.startsWith('/') ? path : `/${path}`
  return `${base}${clean}`
}
