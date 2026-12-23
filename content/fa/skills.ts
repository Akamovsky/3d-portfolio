import type { SkillItem } from '../skills'

/**
 * Persian edition of the skills wall — keywords/categories stay in their
 * original English form (LANGUAGE, FRONTEND, BACKEND, …) while each
 * tagline explains the technology in plain, everyday Persian instead of
 * translating the keyword itself. Ids, names, colors and order match the
 * English dataset.
 */
export const skillsConfigFa: SkillItem[] = [
  {
    id: 'typescript',
    name: 'TypeScript',
    category: 'LANGUAGE',
    color: '#3178c6',
    accentColor: '#235a97',
    description: 'جاوااسکریپت با تایپ؛ خطاها را قبل از اجرا نشان می‌دهد'
  },
  {
    id: 'vue',
    name: 'Vue.js',
    category: 'FRONTEND',
    color: '#42b883',
    accentColor: '#35495e',
    description: 'فریم‌ورک رابط کاربری؛ ساختن صفحه‌های تعاملی را ساده می‌کند'
  },
  {
    id: 'nuxt',
    name: 'Nuxt',
    category: 'FULLSTACK',
    color: '#00dc82',
    accentColor: '#002e3b',
    description: 'روی Vue سوار می‌شود و اپ کامل با رندر سمت سرور می‌سازد'
  },
  {
    id: 'threejs',
    name: 'Three.js',
    category: '3D GRAPHICS',
    color: '#049ef4',
    accentColor: '#003366',
    description: 'ساخت صحنه و گرافیک سه‌بعدی داخل مرورگر با جاوااسکریپت'
  },
  {
    id: 'nodejs',
    name: 'Node.js',
    category: 'BACKEND',
    color: '#5fa04e',
    accentColor: '#333333',
    description: 'جاوااسکریپت بیرون از مرورگر؛ برای سرور، API و کار پس‌زمینه'
  },
  {
    id: 'postgresql',
    name: 'PostgreSQL',
    category: 'BACKEND',
    color: '#4169e1',
    accentColor: '#336791',
    description: 'پایگاه‌داده رابطه‌ای؛ داده‌ها را منظم و با قانون نگه می‌دارد'
  },
  {
    id: 'redis',
    name: 'Redis',
    category: 'BACKEND',
    color: '#dc382d',
    accentColor: '#8f1d15',
    description: 'حافظه سریع در رم؛ برای کش، شمارنده و داده‌های موقت'
  },
  {
    id: 'docker',
    name: 'Docker',
    category: 'DEVOPS',
    color: '#2496ed',
    accentColor: '#0b3b5e',
    description: 'برنامه را در کانتینر می‌بندد تا همه‌جا یکسان اجرا شود'
  },
  {
    id: 'tailwind',
    name: 'Tailwind CSS',
    category: 'DESIGN SYSTEM',
    color: '#38bdf8',
    accentColor: '#0f172a',
    description: 'ابزار CSS؛ ظاهر صفحه را مستقیم با کلاس‌های آماده می‌سازی'
  },
  {
    id: 'react',
    name: 'React',
    category: 'FRONTEND',
    color: '#61dafb',
    accentColor: '#20232a',
    description: 'کتابخانه رابط کاربری؛ ساختن صفحه با بخش‌های آماده و تکراری'
  }
]
