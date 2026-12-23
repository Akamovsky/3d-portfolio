export interface AboutContentConfig {
  /** Title printed on the paper sheet under the portrait. */
  heading: string
  /** Short bio paragraphs printed on the sheet and read while held. */
  paragraphs: string[]
  /** Small-print fictional-content notice anchored to the foot of the sheet. */
  disclaimer: string[]
  /** Normal portrait shown on the sheet (public path). */
  photoSrc: string | null
  /**
   * Horror/scribble variant that flashes over the normal portrait in a short
   * scare loop (normal ~1 s → rapid swaps → back to normal → repeat). Falls
   * back to the normal portrait when missing.
   */
  photoCreepySrc: string | null
}

export const aboutConfig: AboutContentConfig = {
  heading: 'FOLANY',
  paragraphs: [
    "I'm Folany — a product engineer who turns ambitious ideas into fast, considered web software.",
    'Nine years across search, cloud, developer tools and consumer products — from PostgreSQL schemas to GLSL shaders.',
    'I care about the last ten percent: latency you can feel, interfaces that explain themselves, details that hold up.'
  ],
  disclaimer: ['Folany — all content here is fictional.', 'Sample copy; not real projects or claims.'],
  // Portrait pair: friendly headshot + red-scribble scare variant (see
  // aboutPhotoGlitch.ts for the flicker timing). Missing files fall back to
  // the monogram placeholder instead of crashing the paper.
  photoSrc: '/content/about/folany-normal.jpg',
  photoCreepySrc: '/content/about/folany-creepy.jpeg'
}
