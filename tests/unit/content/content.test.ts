import { describe, it, expect } from 'vitest'
import { aboutConfig } from '~~/content/about'
import { projectsConfig } from '~~/content/projects'
import { skillsConfig, SKILL_LOGO_IDS, filterEnabledSkills } from '~~/content/skills'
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
import {
  getAboutContent,
  getProjects,
  getSkills,
  getWindowItems
} from '~~/content/localized'

const HEX_COLOR = /^#[0-9a-f]{6}$/i
const PERSIAN_TEXT = /[\u0600-\u06FF]/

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
    expect(skillsConfig).toHaveLength(30)
    expect(filterEnabledSkills(skillsConfig)).toHaveLength(30)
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


describe('Persian in-world content (separate original copy)', () => {
  it('provides fluent Persian datasets that pass the same content validation', () => {
    const data: ContentData = {
      about: getAboutContent('fa'),
      projects: getProjects('fa'),
      skills: getSkills('fa'),
      windows: getWindowItems('fa'),
      socialLinks: socialLinksConfig
    }
    const result = validateContentData(data)
    expect(result.errors).toEqual([])
    expect(result.warnings).toEqual([])
    expect(result.errors).toEqual(validateContent().errors)
  })

  it('keeps the About sheet portrait assets while localizing its copy', () => {
    const en = getAboutContent('en')
    const fa = getAboutContent('fa')
    expect(fa.photoSrc).toBe(en.photoSrc)
    expect(fa.photoCreepySrc).toBe(en.photoCreepySrc)
    expect(fa.heading).not.toBe(en.heading)
    expect(PERSIAN_TEXT.test(fa.heading)).toBe(true)
    expect(fa.paragraphs.join(' ')).toMatch(PERSIAN_TEXT)
    expect(fa.paragraphs.join(' ')).not.toBe(en.paragraphs.join(' '))
    expect(fa.disclaimer.join(' ')).toMatch(PERSIAN_TEXT)
  })

  it('mirrors project ids, links, colors and stack chips with Persian copy', () => {
    const en = getProjects('en')
    const fa = getProjects('fa')
    expect(fa).toHaveLength(en.length)
    fa.forEach((item, i) => {
      const base = en[i]!
      expect(item.id).toBe(base.id)
      expect(item.link).toBe(base.link)
      expect(item.accentColor).toBe(base.accentColor)
      expect(item.tech).toEqual(base.tech)
      // Project names are always English, even in the Persian edition.
      expect(item.title).toBe(base.title)
      expect(item.title).not.toMatch(PERSIAN_TEXT)
      expect(item.title).toMatch(/^[A-Z0-9.]+$/)
      expect(item.description.join(' ')).toMatch(PERSIAN_TEXT)
      expect(item.description.join(' ')).not.toBe(base.description.join(' '))
    })
  })

  it('uses well-known English project names in both editions', () => {
    const expected = ['STATUSPAGE', 'STRIPE', 'STORYBOOK', 'STELLARIUM', 'GRAFANA', 'THREE.JS']
    expect(getProjects('en').map((p) => p.title)).toEqual(expected)
    expect(getProjects('fa').map((p) => p.title)).toEqual(expected)
  })

  it('mirrors window ids, links and accents with original Persian chapters', () => {
    const en = getWindowItems('en')
    const fa = getWindowItems('fa')
    expect(fa).toHaveLength(en.length)
    fa.forEach((item, i) => {
      const base = en[i]!
      expect(item.id).toBe(base.id)
      expect(item.link).toBe(base.link)
      expect(item.content.accentColor).toBe(base.content.accentColor)
      expect(item.title).not.toBe(base.title)
      expect(item.title).toMatch(PERSIAN_TEXT)
      // The TV's bold heading is the company name, matching the signage.
      expect(item.content.heading).toBe(item.title)
      expect(item.content.heading).toMatch(PERSIAN_TEXT)
      expect(item.content.heading).not.toBe(base.content.heading)
      expect(item.content.paragraphs.join(' ')).toMatch(PERSIAN_TEXT)
      expect(item.content.paragraphs.join(' ')).not.toBe(base.content.paragraphs.join(' '))
    })
  })

  it('names four well-known companies consistently in both editions', () => {
    expect(getWindowItems('en').map((w) => w.title)).toEqual([
      'GOOGLE',
      'MICROSOFT',
      'META',
      'AMAZON'
    ])
    expect(getWindowItems('fa').map((w) => w.title)).toEqual([
      'گوگل',
      'مایکروسافت',
      'متا',
      'آمازون'
    ])
    const hosts = getWindowItems('en').map((w) => new URL(w.link ?? '').hostname)
    expect(hosts).toEqual(['about.google', 'www.microsoft.com', 'about.meta.com', 'www.amazon.com'])
    for (const w of [...getWindowItems('en'), ...getWindowItems('fa')]) {
      expect(w.content.heading).toBe(w.title)
    }
  })

  it('keeps skill keywords in English while defining each technology simply in Persian', () => {
    const en = getSkills('en')
    const fa = getSkills('fa')
    expect(fa).toHaveLength(en.length)
    fa.forEach((item, i) => {
      const base = en[i]!
      expect(item.id).toBe(base.id)
      expect(item.name).toBe(base.name)
      expect(item.color).toBe(base.color)
      expect(item.accentColor).toBe(base.accentColor)
      // Category keywords stay untranslated (LANGUAGE, FRONTEND, BACKEND, …).
      expect(item.category).toBe(base.category)
      expect(item.category).toMatch(/^[A-Z0-9 ]+$/)
      expect(item.enabled).toBe(base.enabled)
      expect(item.description).not.toBe(base.description)
      expect(item.description).toMatch(PERSIAN_TEXT)
    })
  })

  it('lets each skill be toggled on/off with enabled: true / false', () => {
    const baseData: ContentData = {
      about: getAboutContent('en'),
      projects: getProjects('en'),
      skills: getSkills('en').map((item) =>
        item.id === 'vue' ? { ...item, enabled: false } : item
      ),
      windows: getWindowItems('en'),
      socialLinks: socialLinksConfig
    }
    // A valid boolean toggle passes validation and hides the poster.
    expect(validateContentData(baseData).errors).toEqual([])
    expect(filterEnabledSkills(baseData.skills)).toHaveLength(29)
    expect(filterEnabledSkills(baseData.skills).some((s) => s.id === 'vue')).toBe(false)

    // Non-boolean values are rejected with a helpful error.
    const badType: ContentData = {
      ...baseData,
      skills: [{ ...baseData.skills[0]!, enabled: 'yes' as unknown as boolean }]
    }
    expect(
      validateContentData(badType).errors.some((e) => e.path === 'skills[0].enabled')
    ).toBe(true)

    // Disabling everything is allowed but warns that the wall is empty.
    const allOff: ContentData = {
      ...baseData,
      skills: getSkills('en').map((item) => ({ ...item, enabled: false }))
    }
    expect(
      validateContentData(allOff).warnings.some((w) => w.path === 'skills')
    ).toBe(true)
  })

  it('shares the enabled toggle from the English dataset with the Persian edition', () => {
    const first = skillsConfig[0]!
    const previous = first.enabled
    try {
      first.enabled = false
      const en = getSkills('en')
      const fa = getSkills('fa')
      expect(en.find((s) => s.id === first.id)?.enabled).toBe(false)
      expect(fa.find((s) => s.id === first.id)?.enabled).toBe(false)
      expect(filterEnabledSkills(fa).some((s) => s.id === first.id)).toBe(false)
    } finally {
      first.enabled = previous
    }
  })

  it('defaults localized accessors to English', () => {
    expect(getAboutContent('en')).toBe(aboutConfig)
    expect(getProjects('en')).toBe(projectsConfig)
    expect(getSkills('en')).toBe(skillsConfig)
    expect(getWindowItems('en')).toBe(windowItems)
  })
})
