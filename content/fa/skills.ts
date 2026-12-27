import type { SkillItem } from '../skills'

/**
 * Persian edition of the skills wall — keywords/categories stay in their
 * original English form (LANGUAGE, FRONTEND, BACKEND, …) while each
 * tagline explains the technology in plain, everyday Persian instead of
 * translating the keyword itself. Ids, names, colors and order match the
 * English dataset. Visibility (`enabled: true / false`) is controlled once
 * in content/skills.ts and inherited here by id.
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
  },
  {
    id: 'nextjs',
    name: 'Next.js',
    category: 'FRONTEND',
    color: '#ffffff',
    accentColor: '#111111',
    description: 'ری‌اکت روی سرور با مسیریابی بر اساس فایل و رندر سریع'
  },
  {
    id: 'svelte',
    name: 'Svelte',
    category: 'FRONTEND',
    color: '#ff3e00',
    accentColor: '#8a1f00',
    description: 'کامپوننت‌های کامپایل‌شده؛ بدون هزینهٔ اضافه در زمان اجرا'
  },
  {
    id: 'angular',
    name: 'Angular',
    category: 'FRONTEND',
    color: '#dd0031',
    accentColor: '#7a001b',
    description: 'فریم‌ورک کامل برای اپلیکیشن‌های بزرگ و ساخت‌یافته'
  },
  {
    id: 'vite',
    name: 'Vite',
    category: 'FRONTEND',
    color: '#646cff',
    accentColor: '#ffd62e',
    description: 'سرور توسعهٔ فوری و بیلد تولیدی سریع'
  },
  {
    id: 'astro',
    name: 'Astro',
    category: 'FRONTEND',
    color: '#ff5d01',
    accentColor: '#7a2b00',
    description: 'سایت‌های محتوامحور با جزیره‌های تعاملی سبک'
  },
  {
    id: 'redux',
    name: 'Redux',
    category: 'FRONTEND',
    color: '#764abc',
    accentColor: '#3d1f66',
    description: 'مدیریت وضعیت قابل‌پیش‌بینی برای رابط‌های پیچیده'
  },
  {
    id: 'sass',
    name: 'Sass',
    category: 'FRONTEND',
    color: '#cf649a',
    accentColor: '#6b2d48',
    description: 'متغیر، تو در تو نویسی و میکسین برای نوشتن CSS تمیز'
  },
  {
    id: 'python',
    name: 'Python',
    category: 'BACKEND',
    color: '#3776ab',
    accentColor: '#ffd43b',
    description: 'کد خوانا برای ساخت API، پردازش داده و خودکارسازی'
  },
  {
    id: 'go',
    name: 'Go',
    category: 'BACKEND',
    color: '#00add8',
    accentColor: '#005f73',
    description: 'سرویس‌های کامپایل‌شدهٔ ساده با هم‌روندی قوی'
  },
  {
    id: 'rust',
    name: 'Rust',
    category: 'BACKEND',
    color: '#dea584',
    accentColor: '#5c3d2e',
    description: 'سیستم‌های ایمن از نظر حافظه با عملکرد بالا و مطمئن'
  },
  {
    id: 'java',
    name: 'Java',
    category: 'BACKEND',
    color: '#f89820',
    accentColor: '#5382a1',
    description: 'پلتفرم آزموده‌شده برای سرویس‌های سازمانی و پایدار'
  },
  {
    id: 'nestjs',
    name: 'NestJS',
    category: 'BACKEND',
    color: '#e0234e',
    accentColor: '#7d0f27',
    description: 'سرویس‌های ساخت‌یافتهٔ Node.js با تزریق وابستگی'
  },
  {
    id: 'mongodb',
    name: 'MongoDB',
    category: 'BACKEND',
    color: '#47a248',
    accentColor: '#1f5c20',
    description: 'پایگاه‌دادهٔ سندی انعطاف‌پذیر برای داده‌های در حال تغییر'
  },
  {
    id: 'graphql',
    name: 'GraphQL',
    category: 'BACKEND',
    color: '#e10098',
    accentColor: '#6b0048',
    description: 'کوئری‌های API با تایپ مشخص و متناسب با هر کلاینت'
  },
  {
    id: 'kubernetes',
    name: 'Kubernetes',
    category: 'DEVOPS',
    color: '#326ce5',
    accentColor: '#1b3c85',
    description: 'مدیریت کانتینرها، مقیاس‌پذیری و بازیابی خودکار سرویس‌ها'
  },
  {
    id: 'terraform',
    name: 'Terraform',
    category: 'DEVOPS',
    color: '#7b42bc',
    accentColor: '#3b1f5c',
    description: 'زیرساخت به‌صورت کد برای سرویس‌های ابری مختلف'
  },
  {
    id: 'aws',
    name: 'AWS',
    category: 'DEVOPS',
    color: '#ff9900',
    accentColor: '#8a4f00',
    description: 'زیرساخت ابری، ذخیره‌سازی و سرویس‌های مدیریت‌شده'
  },
  {
    id: 'nginx',
    name: 'Nginx',
    category: 'DEVOPS',
    color: '#009639',
    accentColor: '#00521f',
    description: 'پروکسی معکوس سریع، متعادل‌کنندهٔ بار و وب‌سرور'
  },
  {
    id: 'linux',
    name: 'Linux',
    category: 'DEVOPS',
    color: '#fcc624',
    accentColor: '#6b5310',
    description: 'اسکریپت‌نویسی، مدیریت سرور و کار روزمره با ترمینال'
  },
  {
    id: 'githubactions',
    name: 'GitHub Actions',
    category: 'DEVOPS',
    color: '#2088ff',
    accentColor: '#0b3c7a',
    description: 'اجرای خودکار تست، بیلد و انتشار با هر پوش'
  }
]
