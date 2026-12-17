/**
 * Social links shown as wall plaques above the archive crates.
 *
 * DATA-DRIVEN: flip `enabled` to control which plaques exist in the 3D room.
 * Everything (the 3D rig, the hover hint, the click-to-open path) reads this
 * list through `enabledSocialLinks()`, so a disabled entry disappears from
 * every surface — it is not merely hidden.
 *
 * `url: null` keeps the plaque on the wall (and still hoverable/glowing) but
 * marks it as having no data yet: the laser hint says NO DATA and clicking it
 * does nothing. Set a real URL here to turn the plaque live.
 */
export interface SocialLinkItem {
  id: string
  /** Shown on the plaque and in the hover hint. */
  label: string
  /** Opened in a NEW tab when clicked with the laser; null = no data yet. */
  url: string | null
  /** Toggle plaque visibility: false = not built, not hoverable, not clickable. */
  enabled: boolean
}

export const socialLinksConfig: SocialLinkItem[] = [
  {
    id: 'telegram',
    label: 'Telegram',
    url: null, // No Telegram profile yet — plaque hover reports NO DATA
    enabled: true
  },
  {
    id: 'github',
    label: 'GitHub',
    url: 'https://github.com/Akamovsky',
    enabled: true
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    url: null, // No LinkedIn profile yet — plaque hover reports NO DATA
    enabled: true
  }
]

/**
 * The plaques actually displayed. Indexes are positions in THIS array — the
 * 3D rig, the hover hint and the click handler all key off them.
 */
export function enabledSocialLinks(): SocialLinkItem[] {
  return socialLinksConfig.filter((link) => link.enabled)
}

/**
 * Resolved clickable URL for a plaque, or null when it has no data yet.
 * One helper for the hint, the ACT label and the click path so all three
 * always agree on whether a plaque is live.
 */
export function socialLinkUrl(link: SocialLinkItem | null | undefined): string | null {
  if (!link) return null
  const url = link.url?.trim() ?? ''
  return url.length > 0 ? url : null
}
