/**
 * Projects dataset — the portfolio's selected work (fictional sample copy
 * for the persona Folany). Titles are well-known project names and stay in
 * English in every locale.
 *
 * The archive crates in the bright room are generated from this list: one
 * crate per project, its label carrying the project title. Add an entry and
 * the room grows another crate. Opening a crate slides it forward, moves its
 * lid aside and raises a dossier sheet inside with `description` paragraphs,
 * `tech` chips and the optional link. */
export interface ProjectItem {
  id: string
  /** Displayed on the crate's label plate and dossier sheet. */
  title: string
  /** Full explanation paragraphs painted on the in-world dossier sheet. */
  description: string[]
  /** Tech chips shown under the description on the sheet. */
  tech: string[]
  /** Optional live/demo link on the sheet (Enter / touch link pill). */
  link?: string
  accentColor: string
}

export const projectsConfig: ProjectItem[] = [
  {
    id: 'project-1',
    title: 'STATUSPAGE',
    description: [
      'Statuspage turns a chaotic incident into one shared timeline. Responders write an update once, and the service fans it out to the status page, stakeholder emails and chat channels — every message stamped, attributed and kept as an auditable record.',
      'I designed the event-sourced backend in Node.js and PostgreSQL and built the live console in Vue and TypeScript. Updates stream over WebSocket with optimistic reconciliation, so a room full of responders stays in sync even on unreliable connections.',
      'Across a twelve-month pilot with three infrastructure teams, median time to the first public status update fell from fourteen minutes to under three.'
    ],
    tech: ['TypeScript', 'Vue', 'Node.js', 'PostgreSQL', 'WebSocket'],
    link: 'https://www.statuspage.io/',
    accentColor: '#2f9e8f'
  },
  {
    id: 'project-2',
    title: 'STRIPE',
    description: [
      'Stripe powers a double-entry ledger for marketplaces that split payments between sellers, couriers and platforms. Every order becomes a balanced journal entry, so the books reconcile by construction instead of by spreadsheet.',
      'The Node.js and PostgreSQL core enforces invariants inside the database: append-only entries, idempotent captures and row-level locks that keep concurrent payouts consistent. Redis carries hot balances and rate limits, while a small reconciliation worker checks the ledger against the payment provider every night.',
      'It now settles payouts for three marketplaces handling a combined eight million euros a month, with zero duplicate disbursements since launch.'
    ],
    tech: ['Node.js', 'PostgreSQL', 'Redis', 'TypeScript'],
    link: 'https://stripe.com/',
    accentColor: '#c2703d'
  },
  {
    id: 'project-3',
    title: 'STORYBOOK',
    description: [
      'Storybook is a design-system pipeline built on a simple promise: a token changes once and ships everywhere. One source of truth feeds CSS variables, Vue and React components, documentation and automated visual tests.',
      'I wrote the Node.js command-line tool and the AST-based codemods that migrated more than two hundred legacy components without touching product teams’ code. The documentation site is statically rendered with Nuxt, with searchable live examples and a contrast check on every color pair.',
      'Four product teams now release interface changes in hours instead of days; 260 components and 1,400 tokens ship from the same pipeline.'
    ],
    tech: ['TypeScript', 'Vue', 'Nuxt', 'Node.js', 'Tailwind CSS'],
    link: 'https://storybook.js.org/',
    accentColor: '#6c5ce7'
  },
  {
    id: 'project-4',
    title: 'STELLARIUM',
    description: [
      'Stellarium is a real-time atlas of the nearby stars and their known exoplanets, built for the browser. Every star is placed from public catalogue data and drawn with GPU instancing, while custom GLSL shaders handle atmosphere, glow and orbital trails.',
      'I built the scene in Three.js and TypeScript with a fixed render budget: instanced geometry, a single draw call per catalogue, dynamic resolution scaling and a fully static fallback for devices without WebGL2. A Nuxt shell handles deep links to any star, and the whole atlas installs as an offline-capable PWA.',
      'The atlas holds sixty frames per second on integrated laptop graphics while rendering more than 120,000 stars, and has been used as a teaching aid in two astronomy clubs.'
    ],
    tech: ['Three.js', 'GLSL', 'TypeScript', 'Nuxt', 'PWA'],
    link: 'https://stellarium.org/',
    accentColor: '#2b8ce6'
  },
  {
    id: 'project-5',
    title: 'GRAFANA',
    description: [
      'Grafana gives small factories a clear, live view of the shop floor. Machine telemetry arrives over MQTT and WebSocket, availability and output are calculated shift by shift, and operators log downtime reasons with one tap on a rugged tablet.',
      'I built the ingestion service in Node.js, partitioned time-series tables in PostgreSQL, and kept live counters in Redis so the floor display never lags behind the machines. The Vue dashboard redraws at 10 Hz through a Canvas layer and stays readable from across the hall.',
      'On the first production line it cut unplanned downtime reporting from a weekly estimate to a live picture, helping the team recover eleven production hours in the first quarter.'
    ],
    tech: ['Node.js', 'WebSocket', 'Vue', 'PostgreSQL', 'Redis'],
    link: 'https://grafana.com/',
    accentColor: '#d97706'
  },
  {
    id: 'project-6',
    title: 'THREE.JS',
    description: [
      'Three.js is the open-source 3D library that powers the project you are standing inside: a portfolio you explore on foot rather than scroll. This walkthrough is a single continuous 3D space — corridor, glass gallery, archive room and sliding doors — rendered in the browser with Three.js and TypeScript, and built with Nuxt.',
      'The scene is engineered like a game: batched geometry, pre-baked lighting, streamed sections that unload behind occlusion, and a strict sixty-frames-per-second budget on phones. Every texture — the sheet on the desk, the posters, the television screens — is drawn procedurally at runtime, so there are no image downloads.',
      'It also works without a mouse: touch controls, aim-assisted interaction and an in-world dossier sheet keep the whole tour playable on a handset, while the same scene remains fully keyboard- and pointer-locked on desktop.'
    ],
    tech: ['Three.js', 'TypeScript', 'Nuxt', 'GLSL', 'WebGL'],
    link: 'https://threejs.org/',
    accentColor: '#b45f7e'
  }
]
