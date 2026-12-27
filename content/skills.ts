export const SKILL_LOGO_IDS = [
  'vue',
  'nuxt',
  'typescript',
  'threejs',
  'nodejs',
  'tailwind',
  'react',
  'postgresql',
  'redis',
  'docker',
  'nextjs',
  'svelte',
  'angular',
  'vite',
  'astro',
  'redux',
  'sass',
  'python',
  'go',
  'rust',
  'java',
  'nestjs',
  'mongodb',
  'graphql',
  'kubernetes',
  'terraform',
  'aws',
  'nginx',
  'linux',
  'githubactions'
] as const

export type SkillLogoId = (typeof SKILL_LOGO_IDS)[number]

export interface SkillItem {
  /** Logo key; any other id falls back to a letter monogram. */
  id: string
  name: string
  category: string
  color: string // Brand color hex string, e.g. '#42b883'
  description: string
  accentColor?: string
  /**
   * Set to `false` to hide this poster from the skills wall (both languages).
   * Omit or set `true` to show it.
   */
  enabled?: boolean
}

/** Returns the skills that should be rendered on the wall (enabled !== false). */
export function filterEnabledSkills(items: SkillItem[]): SkillItem[] {
  return items.filter((item) => item.enabled !== false)
}

/**
 * Skills wall configuration (fictional sample content for Folany).
 * The picture frames at the far end of the corridor are generated from
 * this list: count, order, names, taglines and brand colours all follow it.
 * Toggle any item with `enabled: true / false`; the flag is shared with the
 * Persian edition by id, so one change hides the poster in both languages.
 */
export const skillsConfig: SkillItem[] = [
  {
    id: 'typescript',
    name: 'TypeScript',
    category: 'LANGUAGE',
    color: '#3178c6',
    accentColor: '#235a97',
    description: 'Strict types from schema to shader',
    enabled: true
  },
  {
    id: 'vue',
    name: 'Vue.js',
    category: 'FRONTEND',
    color: '#42b883',
    accentColor: '#35495e',
    description: 'Composable interfaces with typed state',
    enabled: true
  },
  {
    id: 'nuxt',
    name: 'Nuxt',
    category: 'FULLSTACK',
    color: '#00dc82',
    accentColor: '#002e3b',
    description: 'Server-rendered apps, edge to database',
    enabled: true
  },
  {
    id: 'threejs',
    name: 'Three.js',
    category: '3D GRAPHICS',
    color: '#049ef4',
    accentColor: '#003366',
    description: 'Real-time WebGL scenes, shaders and light',
    enabled: true
  },
  {
    id: 'nodejs',
    name: 'Node.js',
    category: 'BACKEND',
    color: '#5fa04e',
    accentColor: '#333333',
    description: 'Lean services, streams and background jobs',
    enabled: true
  },
  {
    id: 'postgresql',
    name: 'PostgreSQL',
    category: 'BACKEND',
    color: '#4169e1',
    accentColor: '#336791',
    description: 'Relational models that stay honest',
    enabled: true
  },
  {
    id: 'redis',
    name: 'Redis',
    category: 'BACKEND',
    color: '#dc382d',
    accentColor: '#8f1d15',
    description: 'Low-latency state for hot paths',
    enabled: true
  },
  {
    id: 'docker',
    name: 'Docker',
    category: 'DEVOPS',
    color: '#2496ed',
    accentColor: '#0b3b5e',
    description: 'Reproducible builds, uneventful deploys',
    enabled: true
  },
  {
    id: 'tailwind',
    name: 'Tailwind CSS',
    category: 'DESIGN SYSTEM',
    color: '#38bdf8',
    accentColor: '#0f172a',
    description: 'Tokens and utilities that scale together',
    enabled: true
  },
  {
    id: 'react',
    name: 'React',
    category: 'FRONTEND',
    color: '#61dafb',
    accentColor: '#20232a',
    description: 'Component systems for product teams',
    enabled: true
  },
  {
    id: 'nextjs',
    name: 'Next.js',
    category: 'FRONTEND',
    color: '#ffffff',
    accentColor: '#111111',
    description: 'React on the server with file-based routing',
    enabled: true
  },
  {
    id: 'svelte',
    name: 'Svelte',
    category: 'FRONTEND',
    color: '#ff3e00',
    accentColor: '#8a1f00',
    description: 'Compiled components with no runtime overhead',
    enabled: true
  },
  {
    id: 'angular',
    name: 'Angular',
    category: 'FRONTEND',
    color: '#dd0031',
    accentColor: '#7a001b',
    description: 'Batteries-included framework for large apps',
    enabled: true
  },
  {
    id: 'vite',
    name: 'Vite',
    category: 'FRONTEND',
    color: '#646cff',
    accentColor: '#ffd62e',
    description: 'Instant dev server and fast production builds',
    enabled: true
  },
  {
    id: 'astro',
    name: 'Astro',
    category: 'FRONTEND',
    color: '#ff5d01',
    accentColor: '#7a2b00',
    description: 'Content-first sites with islands of interactivity',
    enabled: true
  },
  {
    id: 'redux',
    name: 'Redux',
    category: 'FRONTEND',
    color: '#764abc',
    accentColor: '#3d1f66',
    description: 'Predictable state for complex interfaces',
    enabled: true
  },
  {
    id: 'sass',
    name: 'Sass',
    category: 'FRONTEND',
    color: '#cf649a',
    accentColor: '#6b2d48',
    description: 'Variables, nesting and mixins for CSS',
    enabled: true
  },
  {
    id: 'python',
    name: 'Python',
    category: 'BACKEND',
    color: '#3776ab',
    accentColor: '#ffd43b',
    description: 'Readable code for APIs, data and automation',
    enabled: true
  },
  {
    id: 'go',
    name: 'Go',
    category: 'BACKEND',
    color: '#00add8',
    accentColor: '#005f73',
    description: 'Simple compiled services with strong concurrency',
    enabled: true
  },
  {
    id: 'rust',
    name: 'Rust',
    category: 'BACKEND',
    color: '#dea584',
    accentColor: '#5c3d2e',
    description: 'Memory-safe systems with fearless performance',
    enabled: true
  },
  {
    id: 'java',
    name: 'Java',
    category: 'BACKEND',
    color: '#f89820',
    accentColor: '#5382a1',
    description: 'Battle-tested runtime for enterprise services',
    enabled: true
  },
  {
    id: 'nestjs',
    name: 'NestJS',
    category: 'BACKEND',
    color: '#e0234e',
    accentColor: '#7d0f27',
    description: 'Structured Node.js services with dependency injection',
    enabled: true
  },
  {
    id: 'mongodb',
    name: 'MongoDB',
    category: 'BACKEND',
    color: '#47a248',
    accentColor: '#1f5c20',
    description: 'Flexible document database for evolving schemas',
    enabled: true
  },
  {
    id: 'graphql',
    name: 'GraphQL',
    category: 'BACKEND',
    color: '#e10098',
    accentColor: '#6b0048',
    description: 'Typed API queries tailored to each client',
    enabled: true
  },
  {
    id: 'kubernetes',
    name: 'Kubernetes',
    category: 'DEVOPS',
    color: '#326ce5',
    accentColor: '#1b3c85',
    description: 'Container orchestration, scaling and self-healing',
    enabled: true
  },
  {
    id: 'terraform',
    name: 'Terraform',
    category: 'DEVOPS',
    color: '#7b42bc',
    accentColor: '#3b1f5c',
    description: 'Infrastructure as code across cloud providers',
    enabled: true
  },
  {
    id: 'aws',
    name: 'AWS',
    category: 'DEVOPS',
    color: '#ff9900',
    accentColor: '#8a4f00',
    description: 'Cloud compute, storage and managed services',
    enabled: true
  },
  {
    id: 'nginx',
    name: 'Nginx',
    category: 'DEVOPS',
    color: '#009639',
    accentColor: '#00521f',
    description: 'Fast reverse proxy, load balancer and web server',
    enabled: true
  },
  {
    id: 'linux',
    name: 'Linux',
    category: 'DEVOPS',
    color: '#fcc624',
    accentColor: '#6b5310',
    description: 'Scripting, servers and everyday command line',
    enabled: true
  },
  {
    id: 'githubactions',
    name: 'GitHub Actions',
    category: 'DEVOPS',
    color: '#2088ff',
    accentColor: '#0b3c7a',
    description: 'Automated tests, builds and deployments on push',
    enabled: true
  }
]
