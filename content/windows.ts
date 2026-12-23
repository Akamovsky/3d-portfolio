/**
 * Window Series Configuration (sample career chapters for Folany)
 *
 * The second corridor's window gallery is fully data-driven:
 * - One `WindowItem` entry per window — the corridor physically extends
 *   westward to fit however many windows are listed here.
 * - `windowsLayoutConfig` controls the architectural proportions.
 *
 * Each window is a chapter of the fictional career story, ordered along the
 * corridor: the signage decal above the window carries the company name, the
 * CRT screen behind the glass shows that chapter (heading + word-wrapped
 * explanation paragraphs, scrollable with ↑/↓ keys or a vertical touch drag),
 * and pressing Enter / clicking while standing in front of the window opens
 * the optional company link in a new tab.
 */

export interface WindowContent {
  /** Large heading drawn on the TV screen. */
  heading: string
  /** Explanation paragraphs drawn (word-wrapped) under the heading. */
  paragraphs: string[]
  /** Accent color for the heading, screen ticks and signage underline. */
  accentColor?: string
}

export interface WindowItem {
  /** Stable identifier — future content lookups key off this. */
  id: string
  /** Company name rendered on the signage plate above the window. */
  title: string
  /** TV channel content shown when the player stands in front of this window. */
  content: WindowContent
  /** Optional company site, opened by Enter/tap/click in front of the window. */
  link?: string
}

export interface WindowSeriesConfig {
  /** Distance from the T-junction (x = -2.0) where the window zone begins. */
  startAfterJunction: number
  /** Glazing opening width in meters. */
  windowWidth: number
  /** Glazing opening height in meters. */
  windowHeight: number
  /** Floor to bottom of glazing in meters. */
  sillHeight: number
  /** Center-to-center spacing between adjacent windows in meters. */
  pitch: number
  /** Corridor continuation after the last window, in meters. */
  westMargin: number
  /**
   * Extra hallway length appended AFTER the gallery-proportions factor —
   * the door vestibule at the far end. Grows the tail westward without
   * shifting the window zone.
   */
  endExtension: number
}

export const windowsLayoutConfig: WindowSeriesConfig = {
  // 5.4 - 2.2 = 3.2m between the main north wall's west edge and the window
  // zone: exactly 3 complete wallpaper tiles, so the arrow wall never stretches.
  startAfterJunction: 5.4,
  windowWidth: 1.7,
  windowHeight: 1.7,
  sillHeight: 0.7,
  pitch: 2.2,
  // 0.8667 + 0.2m wall thickness = exactly 1 wallpaper tile between the last
  // window and the west end wall — the return strip never stretches either.
  westMargin: 0.8667,
  // The far-end tail: enough room for the hallway to breathe before the
  // doorway into the bright room.
  endExtension: 2.4
}

/**
 * The window series itself. Add or remove entries to grow or shrink the
 * corridor — walls, floor, ceiling, trim, collision, rail and TV cart all
 * derive from this list's length. Each entry is one chapter of the career:
 * signage title, TV heading, full explanation paragraphs (the long ones
 * need the TV's scroll buttons), and an optional site link.
 */
export const windowItems: WindowItem[] = [
  {
    id: 'window-1',
    title: 'GOOGLE',
    content: {
      heading: 'SEARCH THAT FEELS INSTANT',
      paragraphs: [
        'Google was where I learned how much craft hides behind a simple search box. I joined the Search web team as a junior engineer, shipping small improvements to the results page and seeing up close how a few milliseconds of latency or one confusing label changes the experience for real people.',
        'I worked in TypeScript and web components, wrote A/B experiments with clear guardrails, and spent hours in performance traces learning why a paint that looked instant on my machine still felt slow on a mid-range phone. My first launch was a tiny refinement to result snippets; the review culture around it taught me to bring measurements before arguments.',
        'Two years later I was owning part of the Search page rendering path and mentoring new hires through their first launches. The habit that stayed with me: respect the person on the other side of the screen, and make every millisecond earn its place.'
      ],
      accentColor: '#e0a458'
    },
    link: 'https://about.google/'
  },
  {
    id: 'window-2',
    title: 'MICROSOFT',
    content: {
      heading: 'TOOLS THAT SHIP ON EVERY DESK',
      paragraphs: [
        'At Microsoft I moved into cloud and developer tooling: teams building the Azure portal and the editors millions of engineers open every morning. The bar felt different from a consumer page — one vague error message could cost a whole team an afternoon.',
        'I wrote TypeScript services and reusable web components for cloud dashboards, built accessibility checks into our release pipeline, and helped move a legacy settings screen to a faster, keyboard-first interface. Telemetry and error reporting had to be designed with the same care as the interface itself.',
        'I also ran design reviews with engineers across time zones, kept a written record of every decision, and learned why documentation is part of the product. The dashboard’s median load time dropped by more than half while support tickets about the old screen quietly disappeared.'
      ],
      accentColor: '#3b82f6'
    },
    link: 'https://www.microsoft.com/'
  },
  {
    id: 'window-3',
    title: 'META',
    content: {
      heading: 'INTERFACES FOR BILLIONS OF HANDS',
      paragraphs: [
        'At Meta I worked on the web surfaces behind social apps people open dozens of times a day. Every decision was measured at enormous scale: a component that re-rendered once too often, a transition that landed a frame late, or a screen-reader label that failed to announce the right thing.',
        'I built features in React and TypeScript, profiled long tasks with the performance team, and helped replace a heavy timeline view with a lighter component that kept scroll positions stable. Behind it, GraphQL queries were split and cached so the first screen could paint before the rest settled.',
        'Shipping there meant learning to disagree clearly, test on real devices in low-bandwidth markets, and roll out behind feature flags. I left with a durable respect for accessibility and for performance budgets that are tracked every single day.'
      ],
      accentColor: '#38bdf8'
    },
    link: 'https://about.meta.com/'
  },
  {
    id: 'window-4',
    title: 'AMAZON',
    content: {
      heading: 'SYSTEMS THAT KEEP THEIR PROMISES',
      paragraphs: [
        'Amazon is where I learned what operational ownership really means. I joined an AWS web console team and worked on the dashboards customers use to launch and watch their cloud resources, where a slow page or a vague error can interrupt someone’s production day.',
        'I built front-end features in TypeScript, connected them to resilient APIs, and sat in on incident reviews where every fix included a test and a runbook update. My team replaced a legacy queue view with a streaming table that stayed responsive with thousands of rows.',
        'The culture pushed me to write simple, boring designs I could explain at three in the morning, and to measure every change against customer impact. Working beside operations and support taught me that reliability is a product feature, not just a backend concern.'
      ],
      accentColor: '#f59f00'
    },
    link: 'https://www.amazon.com/'
  }
]
