export interface TechStackItem {
  id: string
  name: string
  category: string
  color: string // Brand color hex string, e.g. '#42b883'
  description: string
  accentColor?: string
}

/**
 * Tech Stack Configuration
 * Picture frames on the opposite wall are dynamically generated to match
 * the exact count, order, and brand colors defined here.
 */
export const techStackConfig: TechStackItem[] = [
  {
    id: 'vue',
    name: 'Vue.js',
    category: 'FRONTEND',
    color: '#42b883',
    accentColor: '#35495e',
    description: 'Progressive Reactive Framework'
  },
  {
    id: 'nuxt',
    name: 'Nuxt',
    category: 'FULLSTACK',
    color: '#00dc82',
    accentColor: '#002e3b',
    description: 'Universal SSR & Hybrid Engine'
  },
  {
    id: 'typescript',
    name: 'TypeScript',
    category: 'LANGUAGE',
    color: '#3178c6',
    accentColor: '#235a97',
    description: 'Strict Type Systems at Scale'
  },
  {
    id: 'threejs',
    name: 'Three.js',
    category: '3D GRAPHICS',
    color: '#049ef4',
    accentColor: '#003366',
    description: 'WebGL Shaders & Spatial 3D'
  },
  {
    id: 'nodejs',
    name: 'Node.js',
    category: 'BACKEND',
    color: '#5fa04e',
    accentColor: '#333333',
    description: 'Event-Driven High-Scale APIs'
  },
  {
    id: 'tailwind',
    name: 'Tailwind CSS',
    category: 'DESIGN SYSTEM',
    color: '#38bdf8',
    accentColor: '#0f172a',
    description: 'Utility-First Modern Styling'
  }
]
