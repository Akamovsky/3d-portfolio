/**
 * Projects dataset — the portfolio's completed work.
 *
 * The archive crates in the bright room are generated from this list: one
 * crate per project, its label carrying the project title. Add an entry and
 * the room grows another crate.
 */
export interface ProjectItem {
  id: string
  /** Displayed on the crate's label plate. */
  title: string
  /** Shown in the reader panel when the crate is clicked. */
  lines: string[]
  accentColor: string
}

export const projectsConfig: ProjectItem[] = [
  {
    id: 'project-1',
    title: 'AURORA DASH',
    lines: ['A neon endless-runner built with', 'Three.js — 60fps on mid phones.'],
    accentColor: '#42b883'
  },
  {
    id: 'project-2',
    title: 'LEDGERLITE',
    lines: ['Offline-first expense tracker.', 'CRDT sync, zero accounts.'],
    accentColor: '#3178c6'
  },
  {
    id: 'project-3',
    title: 'POSTMORTEM.IO',
    lines: ['Incident timelines that write', 'themselves from git history.'],
    accentColor: '#049ef4'
  },
  {
    id: 'project-4',
    title: 'KILNWATCH',
    lines: ['Ceramic kiln telemetry with', 'predictive heat-curve alerts.'],
    accentColor: '#c9a227'
  },
  {
    id: 'project-5',
    title: 'WAYFARER',
    lines: ['Transit routing for rail fans,', 'rendered as strip maps.'],
    accentColor: '#ff3b30'
  },
  {
    id: 'project-6',
    title: 'TINY TERRAIN',
    lines: ['Procedural landscapes in a', 'single fragment shader.'],
    accentColor: '#c9c4b8'
  }
]
