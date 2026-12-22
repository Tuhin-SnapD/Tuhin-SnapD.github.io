// Backdrops. Every file is a real photo, duotoned into the chapter accent and
// listed with its licence and source in CREDITS.md.
const FILES = {
  boisar: '/art/01.webp',
  pune: '/art/02.webp',
  kamala: '/art/03.webp',
  bharuch: '/art/04.webp',
  vadodara: '/art/05.webp',
  fiitjee: '/art/06.webp',
  vit: '/art/07.webp',
  giftcity: '/art/08.webp',
  low: '/art/09.webp',
  payu: '/art/10.webp',
  now: '/art/11.webp'
};

export class Art {
  constructor() {
    this.cache = new Map();
  }
  preload(keys) {
    for (const k of keys) {
      const src = FILES[k];
      if (!src || this.cache.has(k)) continue;
      const im = new Image();
      im.decoding = 'async';
      im.src = src;
      this.cache.set(k, im);
    }
  }
  ready(k) {
    const im = this.cache.get(k);
    return !!(im && im.complete && im.naturalWidth);
  }
  // cover-fit the image into the playfield, dimmed so the game stays legible
  draw(ctx, key, x, y, w, h, alpha = 0.42) {
    const im = this.cache.get(key);
    if (!im || !im.complete || !im.naturalWidth) return;
    const s = Math.max(w / im.naturalWidth, h / im.naturalHeight);
    const dw = im.naturalWidth * s,
      dh = im.naturalHeight * s;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    ctx.restore();
  }
}
