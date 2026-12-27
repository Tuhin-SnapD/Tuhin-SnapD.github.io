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
  // The photos are portrait, 640x960. Cover-fitting one into a wide playfield
  // shows a slice of wall and nothing else, which is what a full-bleed desktop
  // stage looked like. On a wide field the scene is composed in a centred band
  // at full strength, and the rest of the field is a dim continuation of the
  // same photo faded into the ink, so the framing reads as deliberate.
  draw(ctx, key, x, y, w, h, alpha = 0.42) {
    const im = this.cache.get(key);
    if (!im || !im.complete || !im.naturalWidth) return;
    const iw = im.naturalWidth,
      ih = im.naturalHeight;
    // the composed band is given a wide-ish aspect (1.25:1) rather than the
    // photo's own 0.67, so a desktop frame is mostly scene instead of mostly
    // frame; the crop this costs is vertical, which these photos can take
    const bandW = Math.min(w, Math.max(h * 1.25, 380));
    const wide = w > bandW * 1.12;
    ctx.save();
    if (wide) {
      // blurred, so the sides read as the scene continuing out of focus rather
      // than a second copy of the photo cropped to a strip
      const cs = Math.max(w / iw, h / ih);
      ctx.globalAlpha = alpha * 0.38;
      ctx.filter = 'blur(30px) saturate(0.85)';
      ctx.drawImage(im, x + (w - iw * cs) / 2, y + (h - ih * cs) / 2, iw * cs, ih * cs);
      ctx.filter = 'none';
    }
    const bs = wide ? Math.max(bandW / iw, h / ih) : Math.max(w / iw, h / ih);
    const bw = iw * bs,
      bh = ih * bs;
    const bx = x + (w - bw) / 2,
      by = y + (h - bh) / 2;
    ctx.globalAlpha = alpha;
    ctx.drawImage(im, bx, by, bw, bh);
    if (wide) {
      const feather = Math.min(170, bw * 0.28);
      const fadeL = ctx.createLinearGradient(bx - 1, 0, bx + feather, 0);
      fadeL.addColorStop(0, 'rgba(6,8,15,.95)');
      fadeL.addColorStop(1, 'rgba(6,8,15,0)');
      ctx.fillStyle = fadeL;
      ctx.fillRect(bx - 1, y, feather + 1, h);
      const fadeR = ctx.createLinearGradient(bx + bw + 1, 0, bx + bw - feather, 0);
      fadeR.addColorStop(0, 'rgba(6,8,15,.95)');
      fadeR.addColorStop(1, 'rgba(6,8,15,0)');
      ctx.fillStyle = fadeR;
      ctx.fillRect(bx + bw - feather, y, feather + 1, h);
    }
    ctx.restore();
  }
}
