import { describe, it, expect } from 'vitest'
import { aboutConfig } from '~~/content/about'
import { projectsConfig } from '~~/content/projects'
import { skillsConfig, SKILL_LOGO_IDS } from '~~/content/skills'
import { windowItems } from '~~/content/windows'
import {
  socialLinksConfig,
  enabledSocialLinks,
  socialLinkUrl
} from '~~/content/social'
import {
  validateContent,
  validateContentData,
  type ContentData
} from '~~/content/validate'

const HEX_COLOR = /^#[0-9a-f]{6}$/i

describe('portfolio content contract (fictional sample data)', () => {
  it('passes structural validation with no errors or soft warnings', () => {
    const result = validateContent()
    expect(result.errors).toEqual([])
    expect(result.warnings).toEqual([])
  })

  it('ships the Folany persona and fictional-content disclaimer', () => {
    expect(aboutConfig.heading.toUpperCase()).toContain('FOLANY')
    expect(aboutConfig.paragraphs.length).toBeGreaterThanOrEqual(2)
    expect(aboutConfig.paragraphs.join(' ').toLowerCase()).toContain('folany')
    expect(aboutConfig.disclaimer.join(' ').toLowerCase()).toContain('fictional')
    expect(aboutConfig.photoSrc).toMatch(/^\/content\/about\/[\w.-]+\.(jpe?g|png|webp)$/i)
    expect(aboutConfig.photoCreepySrc).toMatch(/^\/content\/about\/[\w.-]+\.(jpe?g|png|webp)$/i)
    expect(aboutConfig.photoCreepySrc).not.toBe(aboutConfig.photoSrc)
  })

  it('ships presentation-ready projects, windows, skills and social plaques', () => {
    expect(projectsConfig.length).toBeGreaterThanOrEqual(1)
    expect(windowItems.length).toBeGreaterThanOrEqual(1)
    expect(skillsConfig.length).toBeGreaterThanOrEqual(1)
    for (const project of projectsConfig) expect(project.accentColor).toMatch(HEX_COLOR)
    for (const skill of skillsConfig) {
      expect(skill.color).toMatch(HEX_COLOR)
      expect(SKILL_LOGO_IDS).toContain(skill.id)
    }
    for (const window of windowItems) {
      expect(window.content.paragraphs.length).toBeGreaterThanOrEqual(1)
      if (window.link) expect(window.link).toMatch(/^https:\/\//)
    }
    const enabled = enabledSocialLinks()
    expect(enabled).toHaveLength(3)
    const github = socialLinksConfig.find((l) => l.id === 'github')
    expect(github?.url).toMatch(/^https:\/\/github\.com\/[^/\s]+$/)
    expect(socialLinkUrl(github)).toBe(github?.url)
    // Telegram / LinkedIn stay on the wall with no data yet: NO DATA + inert.
    for (const id of ['telegram', 'linkedin']) {
      const link = socialLinksConfig.find((l) => l.id === id)
      expect(link?.enabled).toBe(true)
      expect(link?.url).toBeNull()
      expect(socialLinkUrl(link)).toBeNull()
    }
    expect(socialLinkUrl(null)).toBeNull()
    expect(socialLinkUrl({ id: 'x', label: 'X', url: '   ', enabled: true })).toBeNull()
  })

  it('accepts short custom copy (warnings only) so people can use their own data', () => {
    const custom: ContentData = {
      about: {
        heading: 'ME',
        paragraphs: ['Short bio.'],
        disclaimer: ['Sample content.'],
        photoSrc: null,
        photoCreepySrc: null
      },
      projects: [
        {
          id: 'p1',
          title: 'ONE',
          description: ['Tiny project blurb.'],
          tech: ['Vue'],
          accentColor: '#42b883'
        }
      ],
      skills: [
        {
          id: 'my-custom-tool',
          name: 'My Tool',
          category: 'CUSTOM',
          color: '#ffffff',
          description: 'Short tagline'
        }
      ],
      windows: [
        {
          id: 'w1',
          title: 'chapter one',
          content: { heading: 'HELLO', paragraphs: ['Short chapter copy.'] }
        }
      ],
      socialLinks: [
        { id: 'site', label: 'Website', url: 'https://example.com', enabled: true }
      ]
    }
    const result = validateContentData(custom)
    expect(result.errors).toEqual([])
    expect(result.warnings.length).toBeGreaterThan(0)
    // Unknown skill ids get a friendly warning (monogram fallback), not an error.
    expect(result.warnings.some((w) => w.path === 'skills[0].id')).toBe(true)
  })

  it('reports structural errors (bad colours, duplicate ids, broken URLs)', () => {
    const broken: ContentData = {
      about: { heading: '', paragraphs: [], disclaimer: [], photoSrc: 'nope', photoCreepySrc: null },
      projects: [
        {
          id: 'same',
          title: 'A',
          description: [],
          tech: [],
          accentColor: 'blue',
          link: 'ftp://example.com'
        },
        {
          id: 'same',
          title: 'A',
          description: [],
          tech: [],
          accentColor: '#123456'
        }
      ],
      skills: [
        { id: 'x', name: '', category: '', color: 'red', description: '' },
        { id: 'x', name: 'X', category: 'C', color: '#123456', description: 'ok' }
      ],
      windows: [
        { id: 'w', title: 'BAD', content: { heading: '', paragraphs: [] } },
        { id: 'w', title: 'BAD', content: { heading: 'H', paragraphs: ['ok'] } }
      ],
      socialLinks: [
        { id: 's', label: 'S', url: 'not-a-url', enabled: true },
        { id: 's', label: 'S', url: null, enabled: false }
      ]
    }
    const result = validateContentData(broken)
    expect(result.errors.length).toBeGreaterThanOrEqual(8)
    expect(result.errors.some((e) => e.path === 'projects[0].accentColor')).toBe(true)
    expect(result.errors.some((e) => e.path === 'projects[1].id')).toBe(true)
    expect(result.errors.some((e) => e.path === 'socialLinks[0].url')).toBe(true)
  })
})
