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
  'docker'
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
}

/**
 * Skills wall configuration (fictional sample content for Folany).
 * The picture frames at the far end of the corridor are generated from
 * this list: count, order, names, taglines and brand colours all follow it.
 */
export const skillsConfig: SkillItem[] = [
  {
    id: 'typescript',
    name: 'TypeScript',
    category: 'LANGUAGE',
    color: '#3178c6',
    accentColor: '#235a97',
    description: 'Strict types from schema to shader'
  },
  {
    id: 'vue',
    name: 'Vue.js',
    category: 'FRONTEND',
    color: '#42b883',
    accentColor: '#35495e',
    description: 'Composable interfaces with typed state'
  },
  {
    id: 'nuxt',
    name: 'Nuxt',
    category: 'FULLSTACK',
    color: '#00dc82',
    accentColor: '#002e3b',
    description: 'Server-rendered apps, edge to database'
  },
  {
    id: 'threejs',
    name: 'Three.js',
    category: '3D GRAPHICS',
    color: '#049ef4',
    accentColor: '#003366',
    description: 'Real-time WebGL scenes, shaders and light'
  },
  {
    id: 'nodejs',
    name: 'Node.js',
    category: 'BACKEND',
    color: '#5fa04e',
    accentColor: '#333333',
    description: 'Lean services, streams and background jobs'
  },
  {
    id: 'postgresql',
    name: 'PostgreSQL',
    category: 'BACKEND',
    color: '#4169e1',
    accentColor: '#336791',
    description: 'Relational models that stay honest'
  },
  {
    id: 'redis',
    name: 'Redis',
    category: 'BACKEND',
    color: '#dc382d',
    accentColor: '#8f1d15',
    description: 'Low-latency state for hot paths'
  },
  {
    id: 'docker',
    name: 'Docker',
    category: 'DEVOPS',
    color: '#2496ed',
    accentColor: '#0b3b5e',
    description: 'Reproducible builds, uneventful deploys'
  },
  {
    id: 'tailwind',
    name: 'Tailwind CSS',
    category: 'DESIGN SYSTEM',
    color: '#38bdf8',
    accentColor: '#0f172a',
    description: 'Tokens and utilities that scale together'
  },
  {
    id: 'react',
    name: 'React',
    category: 'FRONTEND',
    color: '#61dafb',
    accentColor: '#20232a',
    description: 'Component systems for product teams'
  }
]
