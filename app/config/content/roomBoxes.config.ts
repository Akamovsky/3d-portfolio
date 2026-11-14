import type { WindowContent } from './windows.config'

export interface RoomBoxItem {
  id: string
  title: string
  lines: string[]
  accentColor: string
}

/**
 * Interactive archive crates in the bright room. The laser pointer reveals
 * their labels; clicking one opens its contents. Add entries to grow the
 * crate layout — the rig derives positions from this list's length.
 */
export const roomBoxItems: RoomBoxItem[] = [
  {
    id: 'box-1',
    title: 'ARCHIVE 01 — DESIGN NOTES',
    lines: ['Sketches, layout grids and', 'the reasoning behind them.'],
    accentColor: '#42b883'
  },
  {
    id: 'box-2',
    title: 'ARCHIVE 02 — MOTION STUDIES',
    lines: ['Timing charts and camera', 'experiments in miniature.'],
    accentColor: '#3178c6'
  },
  {
    id: 'box-3',
    title: 'ARCHIVE 03 — SHADER WORK',
    lines: ['Lighting tricks, dithering,', 'and honest render bugs.'],
    accentColor: '#049ef4'
  },
  {
    id: 'box-4',
    title: 'ARCHIVE 04 — SOUND SKETCHES',
    lines: ['Hum, creaks and footsteps', 'recorded on a phone mic.'],
    accentColor: '#c9a227'
  },
  {
    id: 'box-5',
    title: 'ARCHIVE 05 — FAILED BUILDS',
    lines: ['Kept on purpose. Every', 'broken push taught something.'],
    accentColor: '#ff3b30'
  },
  {
    id: 'box-6',
    title: 'ARCHIVE 06 — NEXT UP',
    lines: ['What this corridor becomes', 'once the lights are on.'],
    accentColor: '#c9c4b8'
  }
]
