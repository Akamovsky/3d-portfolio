/**
 * Friendly validation for the user-editable content layer.
 *
 * `errors` are structural problems that would break or confusingly render
 * the scene (missing required fields, duplicate ids, malformed colours/URLs).
 * `warnings` are soft guidance about readability / scene fit — a visitor can
 * ignore them, and the scene still renders. Run with `npm run content:check`.
 */
import { aboutConfig, type AboutContentConfig } from './about'
import { projectsConfig, type ProjectItem } from './projects'
import { socialLinksConfig, type SocialLinkItem } from './social'
import { skillsConfig, SKILL_LOGO_IDS, type SkillItem } from './skills'
import { windowItems, type WindowItem } from './windows'

export interface ContentIssue {
  path: string
  message: string
}

export interface ContentValidation {
  errors: ContentIssue[]
  warnings: ContentIssue[]
}

export interface ContentData {
  about: AboutContentConfig
  projects: ProjectItem[]
  skills: SkillItem[]
  windows: WindowItem[]
  socialLinks: SocialLinkItem[]
}

const HEX = /^#[0-9a-f]{6}$/i
const URL = /^https?:\/\/\S+$/i
const LOGO_IDS = new Set<string>(SKILL_LOGO_IDS)

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

export function validateContentData(data: ContentData): ContentValidation {
  const errors: ContentIssue[] = []
  const warnings: ContentIssue[] = []
  const error = (path: string, message: string) => errors.push({ path, message })
  const warn = (path: string, message: string) => warnings.push({ path, message })

  // ----- About sheet -------------------------------------------------------
  const about = data.about
  if (!isText(about.heading)) error('about.heading', 'Heading must not be empty')
  if (about.heading.trim().length > 18) warn('about.heading', 'Long headings may shrink or wrap on the sheet')
  if (!Array.isArray(about.paragraphs) || about.paragraphs.length === 0) {
    error('about.paragraphs', 'Add at least one bio paragraph')
  } else {
    about.paragraphs.forEach((p, i) => {
      if (!isText(p)) error(`about.paragraphs[${i}]`, 'Paragraph must not be empty')
    })
    if (about.paragraphs.length > 4) warn('about.paragraphs', 'More than 4 paragraphs may crowd the sheet')
    if (about.paragraphs.join(' ').length > 900) warn('about.paragraphs', 'Bio is long for the paper sheet; trim for readability')
  }
  if (!Array.isArray(about.disclaimer) || about.disclaimer.length === 0) {
    warn('about.disclaimer', 'Consider keeping a short fictional/sample-content notice')
  } else if (about.disclaimer.length > 2) {
    warn('about.disclaimer', 'Only the first 2 disclaimer lines fit on the sheet')
  }
  for (const key of ['photoSrc', 'photoCreepySrc'] as const) {
    const value = about[key]
    if (value !== null && (!isText(value) || !value.startsWith('/'))) {
      error(`about.${key}`, 'Use a public path starting with "/" or null to keep the monogram fallback')
    }
  }
  if (about.photoSrc === null) warn('about.photoSrc', 'No portrait photo — the monogram fallback will be drawn')

  // ----- Projects / archive crates ----------------------------------------
  if (!Array.isArray(data.projects) || data.projects.length === 0) {
    error('projects', 'Add at least one project crate')
  } else {
    const ids = new Set<string>()
    const titles = new Set<string>()
    data.projects.forEach((item, i) => {
      const at = `projects[${i}]`
      if (!isText(item.id)) error(`${at}.id`, 'id must not be empty')
      else if (ids.has(item.id)) error(`${at}.id`, `Duplicate id "${item.id}"`)
      else ids.add(item.id)
      if (!isText(item.title)) error(`${at}.title`, 'title must not be empty')
      else if (titles.has(item.title)) error(`${at}.title`, `Duplicate title "${item.title}"`)
      else titles.add(item.title)
      if (isText(item.title) && item.title.length > 16) {
        warn(`${at}.title`, 'Titles over 16 characters get small on the crate label')
      }
      if (!Array.isArray(item.description) || item.description.length === 0) {
        error(`${at}.description`, 'Add at least one description paragraph')
      } else {
        item.description.forEach((p, j) => {
          if (!isText(p)) error(`${at}.description[${j}]`, 'Paragraph must not be empty')
          else if (p.length < 40) warn(`${at}.description[${j}]`, 'Very short copy reads thin on the dossier sheet')
        })
      }
      if (!Array.isArray(item.tech) || item.tech.length === 0) {
        error(`${at}.tech`, 'Add at least one tech chip')
      } else if (item.tech.length > 6) {
        warn(`${at}.tech`, 'More than 6 chips wraps a lot on the dossier sheet')
      }
      if (!HEX.test(item.accentColor)) error(`${at}.accentColor`, 'Use a 6-digit hex colour like "#42b883"')
      if (item.link !== undefined && !URL.test(item.link)) {
        error(`${at}.link`, 'Links must start with http:// or https://')
      }
    })
    if (data.projects.length > 8) {
      warn('projects', 'More than 8 crates no longer fit along the 6 m archive wall')
    }
  }

  // ----- Skills wall -------------------------------------------------------
  if (!Array.isArray(data.skills) || data.skills.length === 0) {
    error('skills', 'Add at least one skill poster')
  } else {
    const ids = new Set<string>()
    data.skills.forEach((item, i) => {
      const at = `skills[${i}]`
      if (!isText(item.id)) error(`${at}.id`, 'id must not be empty')
      else {
        if (ids.has(item.id)) error(`${at}.id`, `Duplicate id "${item.id}"`)
        else ids.add(item.id)
        if (!LOGO_IDS.has(item.id)) {
          warn(`${at}.id`, `No built-in logo for "${item.id}" — a letter monogram will be drawn`)
        }
      }
      if (!isText(item.name)) error(`${at}.name`, 'name must not be empty')
      else if (item.name.length > 14) warn(`${at}.name`, 'Names over 14 characters may overflow the poster')
      if (!isText(item.category)) error(`${at}.category`, 'category must not be empty')
      else if (item.category.length > 16) warn(`${at}.category`, 'Categories over 16 characters may overflow')
      if (!isText(item.description)) error(`${at}.description`, 'tagline must not be empty')
      else if (item.description.length > 64) warn(`${at}.description`, 'Taglines over 64 characters wrap past two lines')
      if (!HEX.test(item.color)) error(`${at}.color`, 'Use a 6-digit hex colour like "#42b883"')
      if (item.accentColor !== undefined && !HEX.test(item.accentColor)) {
        error(`${at}.accentColor`, 'Use a 6-digit hex colour like "#35495e"')
      }
      if (item.enabled !== undefined && typeof item.enabled !== 'boolean') {
        error(`${at}.enabled`, 'Use true or false to show or hide this skill')
      }
    })
    const enabledSkills = data.skills.filter((item) => item.enabled !== false)
    if (enabledSkills.length === 0) {
      warn('skills', 'All skills are disabled — the picture wall will be empty')
    } else if (enabledSkills.length > 30) {
      warn('skills', 'More than 30 enabled posters get small on the wall; disable a few')
    }
  }

  // ----- Gallery windows ---------------------------------------------------
  if (!Array.isArray(data.windows) || data.windows.length === 0) {
    error('windows', 'Add at least one gallery window')
  } else {
    const ids = new Set<string>()
    const titles = new Set<string>()
    data.windows.forEach((item, i) => {
      const at = `windows[${i}]`
      if (!isText(item.id)) error(`${at}.id`, 'id must not be empty')
      else if (ids.has(item.id)) error(`${at}.id`, `Duplicate id "${item.id}"`)
      else ids.add(item.id)
      if (!isText(item.title)) error(`${at}.title`, 'title must not be empty')
      else {
        if (titles.has(item.title)) error(`${at}.title`, `Duplicate title "${item.title}"`)
        else titles.add(item.title)
        if (item.title !== item.title.toUpperCase()) {
          warn(`${at}.title`, 'Signage titles are styled uppercase — uppercase it or let validate remind you')
        }
        if (item.title.length > 13) warn(`${at}.title`, 'Titles over 13 characters shrink on the signage decal')
      }
      const content = item.content
      if (!content || !isText(content.heading)) error(`${at}.content.heading`, 'heading must not be empty')
      else if (content.heading.length > 34) warn(`${at}.content.heading`, 'Headings over 34 characters shrink to fit the TV')
      if (!content || !Array.isArray(content.paragraphs) || content.paragraphs.length === 0) {
        error(`${at}.content.paragraphs`, 'Add at least one explanation paragraph')
      } else {
        content.paragraphs.forEach((p, j) => {
          if (!isText(p)) error(`${at}.content.paragraphs[${j}]`, 'Paragraph must not be empty')
        })
        if (content.paragraphs.length < 2) warn(`${at}.content.paragraphs`, 'One short paragraph may not fill/scroll the TV screen')
        if (content.paragraphs.join(' ').length < 300) {
          warn(`${at}.content.paragraphs`, 'Short copy fits on the TV without scrolling — fine if intentional')
        }
      }
      if (content && content.accentColor !== undefined && !HEX.test(content.accentColor)) {
        error(`${at}.content.accentColor`, 'Use a 6-digit hex colour like "#e0a458"')
      }
      if (item.link !== undefined && !URL.test(item.link)) {
        error(`${at}.link`, 'Links must start with http:// or https://')
      }
    })
  }

  // ----- Social plaques ----------------------------------------------------
  if (!Array.isArray(data.socialLinks)) {
    error('socialLinks', 'Provide an array (it may be empty)')
  } else {
    const ids = new Set<string>()
    data.socialLinks.forEach((item, i) => {
      const at = `socialLinks[${i}]`
      if (!isText(item.id)) error(`${at}.id`, 'id must not be empty')
      else if (ids.has(item.id)) error(`${at}.id`, `Duplicate id "${item.id}"`)
      else ids.add(item.id)
      if (!isText(item.label)) error(`${at}.label`, 'label must not be empty')
      if (item.url !== null) {
        if (!isText(item.url) || !URL.test(item.url)) {
          error(`${at}.url`, 'Use an http(s) URL or null to show NO DATA until the profile exists')
        }
      }
    })
    const enabled = data.socialLinks.filter((l) => l.enabled)
    if (enabled.length > 6) warn('socialLinks', 'More than 6 enabled plaques no longer fit the archive wall')
  }

  return { errors, warnings }
}

export function validateContent(): ContentValidation {
  return validateContentData({
    about: aboutConfig,
    projects: projectsConfig,
    skills: skillsConfig,
    windows: windowItems,
    socialLinks: socialLinksConfig
  })
}
