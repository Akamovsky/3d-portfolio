import type { AboutContentConfig } from '../about'

/**
 * Persian edition of the About sheet — written from scratch for Persian
 * visitors instead of being translated line-by-line from the English copy.
 * Same portrait assets as the English sheet.
 */
export const aboutConfigFa: AboutContentConfig = {
  heading: 'فُلانی',
  paragraphs: [
    'سلام، من فُلانی‌ام؛ مهندس محصول. کارم تبدیل ایده‌های بلندپروازانه به نرم‌افزارهای وب سریع و حساب‌شده است.',
    'نُه سال است در جست‌وجو، فضای ابری، ابزارهای توسعه‌دهنده و محصولات مصرفی کار می‌کنم؛ از طراحی پایگاه‌داده‌های PostgreSQL تا نوشتن شیدرهای GLSL.',
    'برای من جزئیات همان جایی است که کار تمام می‌شود: تأخیری که کاربر حس می‌کند، رابطی که خودش راه را نشان می‌دهد و دقتی که بعد از ماه‌ها هم سر جایش می‌ماند.'
  ],
  disclaimer: ['فُلانی — همهٔ مطالب اینجا خیالی است.', 'متن نمونه؛ پروژه‌ها و ادعاها واقعی نیستند.'],
  photoSrc: '/content/about/folany-normal.jpg',
  photoCreepySrc: '/content/about/folany-creepy.jpeg'
}
