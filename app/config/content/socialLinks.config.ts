/**
 * Social links shown as wall plaques above the archive crates.
 *
 * DATA-DRIVEN: flip `enabled` to control which plaques exist in the 3D room.
 * Everything (the 3D rig, the hover hint, the click-to-open path) reads this
 * list through `enabledSocialLinks()`, so a disabled entry disappears from
 * every surface — it is not merely hidden.
 *
 * ⚠️ Replace the placeholder URLs with the real profiles before shipping.
 */
export interface SocialLinkItem {
  id: string
  /** Shown on the plaque and in the hover hint. */
  label: string
  /** Opened in a NEW tab when the plaque is clicked with the laser. */
  url: string
  /** Toggle plaque visibility: false = not built, not hoverable, not clickable. */
  enabled: boolean
}

export const socialLinksConfig: SocialLinkItem[] = [
  {
    id: 'telegram',
    label: 'Telegram',
    url: 'https://t.me/your_telegram_handle', // TODO: real Telegram profile
    enabled: true
  },
  {
    id: 'github',
    label: 'GitHub',
    url: 'https://github.com/Akam-Nejati',
    enabled: true
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    url: 'https://www.linkedin.com/in/your-linkedin-handle', // TODO: real LinkedIn profile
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
