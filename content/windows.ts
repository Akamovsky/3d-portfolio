/**
 * Window Series Configuration (fictional sample content for Folany)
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
    title: 'COPPERLEAF',
    content: {
      heading: 'FOUNDATIONS, SHIPPED DAILY',
      paragraphs: [
        'Copperleaf was a ten-person product studio where I started as its first junior developer, building marketing sites and booking tools for local businesses. In a team that small nobody scoped the work down for me, so I learned to ask questions early, estimate honestly and finish what I had started.',
        'I worked in React, TypeScript and plain CSS, and owned the unglamorous parts too: DNS cutovers, analytics, weekly client demos and the release checklist. Two years and twenty-eight launches later I was leading the frontend on the studio’s largest project — a multi-branch booking platform that is still running today.',
        'The lesson that stayed with me: craft is a habit, not a special occasion. Clean markup, fast pages and clear handover notes were part of the job every single day.'
      ],
      accentColor: '#e0a458'
    },
    link: 'https://example.com/copperleaf'
  },
  {
    id: 'window-2',
    title: 'LEDGERWORKS',
    content: {
      heading: 'MONEY THAT MOVES EXACTLY ONCE',
      paragraphs: [
        'Ledgerworks builds the ledger and payout rails behind online marketplaces. I joined as its fourth engineer and spent three years on the Node.js and PostgreSQL services that move money between buyers, sellers and banks — code where correctness is the feature.',
        'I designed the idempotency layer that every money-moving endpoint still uses, led the migration from nightly batch reconciliation to event-driven clearing, and pushed double-entry invariants down into the database itself. Webhook delivery moved to Redis-backed workers with dead-letter replay, so a downstream outage became a delay, never a lost payment.',
        'Earning trust on that team meant writing runbooks as carefully as code. Within two years I was leading the payments squad of six, mentoring two junior engineers into confident owners of production services, and holding reconciliation errors below one part in ten million, quarter after quarter.'
      ],
      accentColor: '#3b82f6'
    },
    link: 'https://example.com/ledgerworks'
  },
  {
    id: 'window-3',
    title: 'HARBORLIGHT',
    content: {
      heading: 'OBSERVABILITY, MADE CALM',
      paragraphs: [
        'Harborlight is a log, metric and trace platform for teams running Kubernetes. I led a product squad of seven through three major releases, owning the path from ingestion pipeline to the query workbench where engineers actually ask their questions.',
        'The work was full-stack under real pressure: Nuxt dashboards rendering million-point queries, Node.js APIs streaming results over WebSocket, and a query planner in front of a columnar store on PostgreSQL. I introduced query cancellation, cursor pagination and per-tenant rate limits, which brought median dashboard loads from 6.2 seconds down to 900 milliseconds.',
        'I also ran the on-call rotation and the post-incident review ritual: blameless write-ups, action items with named owners, dashboards updated before an incident closes. Those small habits carried availability from 99.6% to 99.95% across four consecutive quarters.'
      ],
      accentColor: '#38bdf8'
    },
    link: 'https://example.com/harborlight'
  },
  {
    id: 'window-4',
    title: 'ORRERY LABS',
    content: {
      heading: 'INTERFACES YOU CAN WALK THROUGH',
      paragraphs: [
        'Orrery Labs is the independent design-engineering studio I now run as technical director, partnering with product teams who want something more memorable than another dashboard. We take on the whole arc: product strategy, interaction design, engineering and launch.',
        'Recent work spans a WebGL configurator for a furniture maker, a real-time collaborative floor-plan editor, and the walkable portfolio you are standing in. I lead the architecture and stay hands-on — TypeScript and Vue on the surface, Node.js and PostgreSQL underneath, Three.js and custom shaders wherever pixels need to carry meaning.',
        'We keep the studio deliberately small: three engineers, a designer and a producer, two clients at a time. That constraint is the point — senior attention on every commit, measurable performance budgets written into every engagement, and work we are proud to sign.'
      ],
      accentColor: '#f59f00'
    },
    link: 'https://example.com/orrery-labs'
  }
]
