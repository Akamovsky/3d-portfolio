import { describe, it, expect } from 'vitest'
import { aboutConfig } from '~/config/content/about.config'
import { projectsConfig } from '~/config/content/projects.config'
import { techStackConfig } from '~/config/content/techStack.config'
import { windowItems } from '~/config/content/windows.config'
import { socialLinksConfig, enabledSocialLinks, socialLinkUrl } from '~/config/content/socialLinks.config'

const HEX_COLOR = /^#[0-9a-f]{6}$/i
// Logo keys drawn by createTechPosterTexture's switch — any other id falls
// back to a letter monogram, so the default stack should stay inside this set.
const SUPPORTED_LOGO_IDS = new Set([
  'vue',
  'nuxt',
  'typescript',
  'threejs',
  'nodejs',
  'tailwind',
  'react',
  'postgresql',
  'redis',
  'docker'
])

describe('portfolio content contract (Folany persona, fictional sample data)', () => {
  it('presents the About sheet as Folany with a fictional-content notice', () => {
    expect(aboutConfig.heading.toUpperCase()).toContain('FOLANY')
    expect(aboutConfig.paragraphs.length).toBeGreaterThanOrEqual(2)
    expect(aboutConfig.paragraphs.length).toBeLessThanOrEqual(4)
    expect(aboutConfig.paragraphs.join(' ').toLowerCase()).toContain('folany')
    expect(aboutConfig.disclaimer.join(' ').toLowerCase()).toContain('fictional')
    expect(aboutConfig.disclaimer.length).toBeLessThanOrEqual(2)
    // Portrait pair: normal headshot + creepy variant, both shipped from
    // public/ and switched by the About sheet scare loop.
    expect(typeof aboutConfig.photoSrc).toBe('string')
    expect(typeof aboutConfig.photoCreepySrc).toBe('string')
    expect(aboutConfig.photoSrc).toMatch(/^\/images\/about\/[\w-]+\.(jpe?g|png|webp)$/i)
    expect(aboutConfig.photoCreepySrc).toMatch(/^\/images\/about\/[\w-]+\.(jpe?g|png|webp)$/i)
    expect(aboutConfig.photoCreepySrc).not.toBe(aboutConfig.photoSrc)
  })

  it('ships six distinct, presentation-ready projects', () => {
    expect(projectsConfig).toHaveLength(6)
    expect(new Set(projectsConfig.map((p) => p.id)).size).toBe(projectsConfig.length)
    expect(new Set(projectsConfig.map((p) => p.title)).size).toBe(projectsConfig.length)
    for (const project of projectsConfig) {
      // Label plate title: short enough to stay legible on the crate.
      expect(project.title.length).toBeGreaterThan(2)
      expect(project.title.length).toBeLessThanOrEqual(16)
      expect(project.description.length).toBeGreaterThanOrEqual(2)
      expect(project.description.length).toBeLessThanOrEqual(4)
      for (const paragraph of project.description) {
        expect(paragraph.length).toBeGreaterThan(60)
      }
      expect(project.tech.length).toBeGreaterThanOrEqual(3)
      expect(project.tech.length).toBeLessThanOrEqual(6)
      expect(project.accentColor).toMatch(HEX_COLOR)
      if (project.link) expect(project.link).toMatch(/^https:\/\//)
    }
  })

  it('keeps every tech stack entry logo-compatible and concise for the poster', () => {
    expect(techStackConfig.length).toBeGreaterThanOrEqual(8)
    expect(new Set(techStackConfig.map((t) => t.id)).size).toBe(techStackConfig.length)
    for (const tech of techStackConfig) {
      expect(SUPPORTED_LOGO_IDS.has(tech.id)).toBe(true)
      expect(tech.name.length).toBeLessThanOrEqual(14)
      expect(tech.category.length).toBeLessThanOrEqual(16)
      // 22px bold tagline wrapped into the 512px poster: keep it to two lines.
      expect(tech.description.length).toBeGreaterThan(8)
      expect(tech.description.length).toBeLessThanOrEqual(64)
      expect(tech.color).toMatch(HEX_COLOR)
    }
  })

  it('ships four career-chapter windows with scrollable, well-formed TV copy', () => {
    expect(windowItems).toHaveLength(4)
    expect(new Set(windowItems.map((w) => w.id)).size).toBe(windowItems.length)
    expect(new Set(windowItems.map((w) => w.title)).size).toBe(windowItems.length)
    for (const item of windowItems) {
      // Signage plate: 40px Georgia + 10px tracking on a 512px canvas, with a
      // shrink fallback — keep names short and uppercase for the plate.
      expect(item.title).toBe(item.title.toUpperCase())
      expect(item.title.length).toBeLessThanOrEqual(13)
      // TV heading: 72px auto-fit, never below 40px; long headings would
      // shrink to the floor and crowd the text column.
      expect(item.content.heading.length).toBeLessThanOrEqual(34)
      expect(item.content.paragraphs.length).toBeGreaterThanOrEqual(2)
      expect(item.content.paragraphs.length).toBeLessThanOrEqual(4)
      // The TV scrolls by 3 lines; give every window enough copy to scroll.
      const totalChars = item.content.paragraphs.join(' ').length
      expect(totalChars).toBeGreaterThan(650)
      expect(item.content.accentColor).toMatch(HEX_COLOR)
      expect(item.link).toMatch(/^https:\/\//)
    }
  })

  it('keeps three enabled social plaques; only GitHub is live so far', () => {
    const enabled = enabledSocialLinks()
    expect(enabled).toHaveLength(3)
    expect(new Set(socialLinksConfig.map((l) => l.id)).size).toBe(socialLinksConfig.length)
    const byId = new Map(socialLinksConfig.map((l) => [l.id, l]))

    const github = byId.get('github')
    expect(github?.url).toMatch(/^https:\/\/github\.com\/[^/\s]+$/)
    expect(socialLinkUrl(github)).toBe(github?.url)

    // Telegram / LinkedIn stay on the wall with no data yet: the hover hint
    // reports NO DATA and clicks stay inert until a URL is added.
    for (const id of ['telegram', 'linkedin']) {
      const link = byId.get(id)
      expect(link?.enabled).toBe(true)
      expect(link?.url).toBeNull()
      expect(socialLinkUrl(link)).toBeNull()
    }
    for (const link of socialLinksConfig) {
      expect(link.label.length).toBeGreaterThan(0)
      if (link.url !== null) expect(link.url).toMatch(/^https:\/\//)
    }
    expect(socialLinkUrl(null)).toBeNull()
    expect(socialLinkUrl({ id: 'x', label: 'X', url: '   ', enabled: true })).toBeNull()
  })
})
