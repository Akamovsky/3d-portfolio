import { aboutConfig, type AboutContentConfig } from './about'
import { projectsConfig, type ProjectItem } from './projects'
import { skillsConfig, type SkillItem } from './skills'
import { windowItems, type WindowItem } from './windows'
import { aboutConfigFa } from './fa/about'
import { projectsConfigFa } from './fa/projects'
import { skillsConfigFa } from './fa/skills'
import { windowItemsFa } from './fa/windows'

export type ContentLocale = 'en' | 'fa'

/**
 * Localized in-world content accessors. Persian has its own original copy
 * (content/fa/*) with matching ids/links/colors, so every DOM panel and
 * canvas texture can read the data for the active locale.
 */
export function getAboutContent(locale: ContentLocale): AboutContentConfig {
  return locale === 'fa' ? aboutConfigFa : aboutConfig
}

export function getProjects(locale: ContentLocale): ProjectItem[] {
  return locale === 'fa' ? projectsConfigFa : projectsConfig
}

export function getWindowItems(locale: ContentLocale): WindowItem[] {
  return locale === 'fa' ? windowItemsFa : windowItems
}

export function getSkills(locale: ContentLocale): SkillItem[] {
  return locale === 'fa' ? skillsConfigFa : skillsConfig
}
