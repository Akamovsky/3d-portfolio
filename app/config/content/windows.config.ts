/**
 * Window Series Configuration
 *
 * The second corridor's window gallery is fully data-driven:
 * - One `WindowItem` entry per window — the corridor physically extends
 *   westward to fit however many windows are listed here.
 * - `windowsLayoutConfig` controls the architectural proportions.
 *
 * Each window carries its own signage title and TV content: a broadcast
 * cart rolls along the rail behind the windows and tunes into the content
 * of whichever window the player stands in front of.
 */

export interface WindowContent {
  /** Large heading drawn on the TV screen. */
  heading: string
  /** Body lines drawn under the heading. */
  lines: string[]
  /** Accent color for the heading, screen ticks and signage underline. */
  accentColor?: string
}

export interface WindowItem {
  /** Stable identifier — future content lookups key off this. */
  id: string
  /** Signage title rendered on the plate above the window. */
  title: string
  /** TV channel content shown when the player stands in front of this window. */
  content: WindowContent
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
 * derive from this list's length.
 */
export const windowItems: WindowItem[] = [
  {
    id: 'window-1',
    title: 'PROJECTS',
    content: {
      heading: 'SELECTED WORK',
      lines: ['Case studies roll in', 'on this channel.'],
      accentColor: '#42b883'
    }
  },
  {
    id: 'window-2',
    title: 'ABOUT',
    content: {
      heading: 'WHO I AM',
      lines: ['The story behind', 'the work.'],
      accentColor: '#3178c6'
    }
  },
  {
    id: 'window-3',
    title: 'STACK',
    content: {
      heading: 'TOOLS & CRAFT',
      lines: ['The gear behind', 'the pixels.'],
      accentColor: '#049ef4'
    }
  },
  {
    id: 'window-4',
    title: 'CONTACT',
    content: {
      heading: 'SAY HELLO',
      lines: ['Open a channel', 'anytime.'],
      accentColor: '#ff3b30'
    }
  }
]
